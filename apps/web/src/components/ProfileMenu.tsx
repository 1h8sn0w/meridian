import { useState } from 'react'
import { Check, GearSix } from '@phosphor-icons/react'
import { useActiveProfile } from '../lib/active-profile'
import { useMeals, useProfiles } from '../lib/data/queries'
import type { AppProfile } from '../lib/data/model'
import { useMessages } from '../lib/i18n/use-messages'
import {
  SEARCH_FROM,
  STACK_NARROW,
  STACK_WIDE,
  activeFirst,
  findProfiles,
  hiddenCount,
  profileInitials,
} from '../lib/profile-stack'
import { ProfilesSheet } from './ProfilesSheet'
import { Avatar, Button, Empty, Field, Sheet } from './ui'

export function ProfileMenu({ familyId }: { familyId: string }) {
  const profilesRead = useProfiles()
  const profiles = profilesRead.data
  const { profile, setActive } = useActiveProfile(profiles)
  const [open, setOpen] = useState(false)
  const [managing, setManaging] = useState(false)
  const t = useMessages().profileSwitcher

  if (!profile) {
    return profilesRead.isLoading ? (
      <span
        aria-hidden
        className="flex h-9 flex-none rounded-full border border-transparent p-0.5"
      >
        <span className="h-8 w-8" />
      </span>
    ) : null
  }

  const stack = activeFirst(profiles, profile.id).slice(0, STACK_WIDE)
  const initial = profileInitials(profiles)
  const narrowMore = hiddenCount(profiles.length, STACK_NARROW)
  const wideMore = hiddenCount(profiles.length, STACK_WIDE)

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={t.open(profile.name, profiles.length)}
        title={t.open(profile.name, profiles.length)}
        onClick={() => setOpen(true)}
        className="flex h-9 flex-none cursor-pointer items-center rounded-full border border-line bg-app-solid p-0.5 transition-colors duration-300 hover:border-accent motion-safe:transition motion-safe:ease-spring motion-safe:active:scale-97"
      >
        {stack.map((member, index) => (
          <span
            key={member.id}
            style={{ zIndex: stack.length - index }}
            className={`relative rounded-full ring-2 ${
              index === 0 ? 'ring-accent' : '-ml-2.5 ring-app-solid'
            } ${index >= STACK_NARROW ? 'hidden header-md:inline-flex' : 'inline-flex'}`}
          >
            <Avatar
              letter={initial(member)}
              color={member.color}
              className={
                index === 0 ? 'inset-ring-2 inset-ring-app-solid' : undefined
              }
            />
          </span>
        ))}
        {narrowMore > 0 ? (
          <MoreChip
            count={narrowMore}
            className="inline-flex header-md:hidden"
          />
        ) : null}
        {wideMore > 0 ? (
          <MoreChip count={wideMore} className="hidden header-md:inline-flex" />
        ) : null}
      </button>

      {open ? (
        <ProfilePicker
          profiles={profiles}
          activeId={profile.id}
          onPick={setActive}
          onManage={() => setManaging(true)}
          onClose={() => setOpen(false)}
        />
      ) : null}

      {managing ? (
        <ManageProfiles
          profiles={profiles}
          familyId={familyId}
          onClose={() => setManaging(false)}
        />
      ) : null}
    </>
  )
}

function MoreChip({ count, className }: { count: number; className: string }) {
  return (
    <span
      aria-hidden
      className={`relative z-0 -ml-2.5 h-8 min-w-8 items-center justify-center rounded-full bg-chip px-2 font-mono text-xs font-semibold tabular-nums text-content ring-2 ring-app-solid ${className}`}
    >
      +{count}
    </span>
  )
}

function ProfilePicker({
  profiles,
  activeId,
  onPick,
  onManage,
  onClose,
}: {
  profiles: ReadonlyArray<AppProfile>
  activeId: string
  onPick: (id: string) => void
  onManage: () => void
  onClose: () => void
}) {
  const messages = useMessages()
  const t = messages.profileSwitcher
  const [query, setQuery] = useState('')
  const found = findProfiles(profiles, query)
  const initial = profileInitials(profiles)

  return (
    <Sheet title={messages.profiles.title} onClose={onClose}>
      {(close) => (
        <>
          {profiles.length >= SEARCH_FROM ? (
            <Field
              type="search"
              label={t.search}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          ) : null}

          {found.length ? (
            <ul className="m-0 mb-3 list-none p-0">
              {found.map((member) => {
                const active = member.id === activeId
                return (
                  <li key={member.id}>
                    <button
                      type="button"
                      aria-current={active ? 'true' : undefined}
                      onClick={() => {
                        onPick(member.id)
                        close()
                      }}
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl border-0 px-2 py-2 text-left transition-colors duration-300 hover:bg-accent-soft ${
                        active ? 'bg-accent-soft' : 'bg-transparent'
                      }`}
                    >
                      <Avatar letter={initial(member)} color={member.color} />
                      <span className="min-w-0 flex-1">
                        <span className="block overflow-hidden text-ellipsis whitespace-nowrap text-sm font-medium text-content">
                          {member.name}
                        </span>
                        <span className="block font-mono text-xs tabular-nums text-muted">
                          {messages.profiles.corridor(
                            member.targetCalories,
                            member.corridor,
                          )}
                        </span>
                      </span>
                      {active ? (
                        <Check
                          aria-hidden
                          size={18}
                          weight="bold"
                          className="flex-none text-accent"
                        />
                      ) : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="mb-3">
              <Empty>{t.notFound}</Empty>
            </div>
          )}

          <Button
            block
            onClick={() => {
              close()
              onManage()
            }}
          >
            <GearSix aria-hidden size={18} />
            {t.manage}
          </Button>
        </>
      )}
    </Sheet>
  )
}

function ManageProfiles({
  profiles,
  familyId,
  onClose,
}: {
  profiles: ReadonlyArray<AppProfile>
  familyId: string
  onClose: () => void
}) {
  const meals = useMeals().data
  return (
    <ProfilesSheet
      profiles={profiles}
      meals={meals}
      familyId={familyId}
      onClose={onClose}
    />
  )
}
