import assert from 'node:assert/strict'
import { once } from 'node:events'
import net from 'node:net'
import type { AddressInfo } from 'node:net'
import { mock, test } from 'node:test'
import { LOGO } from './letters/letters.ts'
import { createMailer, LETTERS_PER_HOUR, smtpDelivery } from './mailer.ts'

const FROM = 'Meridian <no-reply@meridian.example>'
const TO = 'user@example.com'
const LINK = 'https://meridian.example/auth/reset-password/secret-token'

async function fakeSmtp(rcptReply = '250 OK') {
  const commands: string[] = []
  let message = ''
  let received = () => {}
  const done = new Promise<void>((resolve) => {
    received = resolve
  })
  const server = net.createServer((socket) => {
    let inData = false
    let buffer = ''
    socket.write('220 fake ESMTP\r\n')
    socket.on('error', () => {})
    socket.on('data', (chunk) => {
      buffer += chunk.toString()
      let end = buffer.indexOf('\r\n')
      while (end >= 0) {
        const line = buffer.slice(0, end)
        buffer = buffer.slice(end + 2)
        end = buffer.indexOf('\r\n')
        if (inData) {
          if (line === '.') {
            inData = false
            socket.write('250 queued\r\n')
            received()
          } else {
            message += line + '\n'
          }
          continue
        }
        commands.push(line)
        const verb = line.slice(0, 4).toUpperCase()
        if (verb === 'DATA') {
          inData = true
          socket.write('354 go\r\n')
        } else if (verb === 'RCPT') {
          socket.write(rcptReply + '\r\n')
        } else if (verb === 'QUIT') {
          socket.end('221 bye\r\n')
        } else {
          socket.write('250 OK\r\n')
        }
      }
    })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  return {
    url: `smtp://127.0.0.1:${port}`,
    commands,
    done,
    message: () => message,
    close: () => server.close(),
  }
}

test('лист доходить до SMTP-сервера з MAIL_FROM, текстовою частиною й HTML', async () => {
  const smtp = await fakeSmtp()
  createMailer(FROM, smtpDelivery(smtp.url)).send('reset', TO, LINK, undefined)
  await smtp.done
  smtp.close()

  assert.ok(
    smtp.commands.some((line) =>
      line.startsWith('MAIL FROM:<no-reply@meridian.example>'),
    ),
  )
  assert.ok(smtp.commands.some((line) => line.startsWith(`RCPT TO:<${TO}>`)))
  assert.match(smtp.message(), /^From: Meridian <no-reply@meridian\.example>$/m)
  assert.match(smtp.message(), /^Auto-Submitted: auto-generated$/m)
  assert.match(smtp.message(), /multipart\/alternative/)
  assert.match(smtp.message(), /text\/plain; charset=utf-8/)
  assert.match(smtp.message(), /text\/html; charset=utf-8/)
})

test('лист несе логотип усередині: HTML посилається на нього за cid, текстова частина лишається', async () => {
  const smtp = await fakeSmtp()
  createMailer(FROM, smtpDelivery(smtp.url)).send('reset', TO, LINK, undefined)
  await smtp.done
  smtp.close()

  const parts = smtp
    .message()
    .split(/^--.+\n/m)
    .map((part) => {
      const [head = '', ...body] = part.split('\n\n')
      return { head, body: body.join('\n\n') }
    })
  const order = parts.map(
    ({ head }) => head.match(/^Content-Type: ([^;]+)/m)?.[1],
  )
  assert.deepEqual(order.filter(Boolean), [
    'multipart/alternative',
    'text/plain',
    'multipart/related',
    'text/html',
    'image/png',
  ])
  const html = parts[order.indexOf('text/html')]!
  const image = parts[order.indexOf('image/png')]!
  assert.match(html.head, /^Content-Transfer-Encoding: quoted-printable$/m)
  assert.match(image.head, /^Content-Disposition: inline;/m)
  assert.match(image.head, /^Content-Transfer-Encoding: base64$/m)
  assert.ok(Buffer.from(image.body, 'base64').equals(LOGO.content))
  const cid = image.head.match(/^Content-ID: <(.+)>$/m)?.[1]
  assert.ok(cid)
  const source = html.body.replaceAll('=\n', '').replaceAll('=3D', '=')
  assert.ok(source.includes(`src="cid:${cid}"`))
})

test('відмова SMTP у журналі — лише код: без адреси, посилання й тексту сервера', async (t) => {
  const smtp = await fakeSmtp(`550 no such user ${TO}`)
  const logged = new Promise<string>((resolve) => {
    t.mock.method(console, 'error', (...parts: unknown[]) =>
      resolve(parts.join(' ')),
    )
  })
  createMailer(FROM, smtpDelivery(smtp.url)).send('reset', TO, LINK, undefined)
  assert.equal(await logged, 'лист reset не надіслано: EENVELOPE 550')
  smtp.close()
})

test('на одну адресу — не більше трьох листів одного виду за годину, далі знову можна', (t) => {
  mock.timers.enable({ apis: ['Date'], now: Date.now() })
  t.after(() => mock.timers.reset())
  const warn = t.mock.method(console, 'warn', () => {})
  const sent: string[] = []
  const mailer = createMailer(FROM, async ({ to }) => sent.push(to))

  for (let i = 0; i < LETTERS_PER_HOUR + 2; i += 1) {
    mailer.send('reset', i % 2 ? TO : TO.toUpperCase(), LINK, undefined)
  }
  assert.equal(sent.length, LETTERS_PER_HOUR)
  assert.deepEqual(warn.mock.calls[0]!.arguments, [
    'лист reset не надіслано: ліміт на адресу',
  ])

  mailer.send('confirm', TO, LINK, undefined)
  mailer.send('reset', 'other@example.com', LINK, undefined)
  assert.equal(sent.length, LETTERS_PER_HOUR + 2)

  mock.timers.tick(60 * 60 * 1000)
  mailer.send('reset', TO, LINK, undefined)
  assert.equal(sent.length, LETTERS_PER_HOUR + 3)
})
