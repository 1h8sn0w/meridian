import { useState } from 'react'
import type { CSSProperties } from 'react'
import { usePowerSync } from '@powersync/react'
import { DEFAULTS, formatMealCalories } from '@meridian/core'
import type { Meal, PortionLetter } from '@meridian/core'
import { DEFAULT_PROFILE_COLOR, PROFILE_COLORS } from '../lib/active-profile'
import { profileInitials } from '../lib/profile-stack'
import {
  deleteProfile,
  insertProfile,
  updateProfile,
} from '../lib/data/mutations'
import { fieldText, validateProfile } from '../lib/forms'
import type { ProfileDraft } from '../lib/forms'
import type { AppProfile } from '../lib/data/model'
import { Plus } from '@phosphor-icons/react'
import { useMessages } from '../lib/i18n/use-messages'
import {
  Avatar,
  Button,
  Field,
  Hint,
  LinkButton,
  SelectField,
  Sheet,
  Tag,
  Warn,
} from './ui'

function draftOf(profile: AppProfile | null): ProfileDraft {
  if (!profile) {
    return {
      id: null,
      name: '',
      targetCalories: String(DEFAULTS.targetCalories),
      corridor: String(DEFAULTS.corridor),
      color: DEFAULT_PROFILE_COLOR,
      portion: '',
      sharedPlanWith: '',
      goalProtein: '',
      goalFat: '',
      goalCarbs: '',
      mealIds: null,
      withSnack: true,
    }
  }
  return {
    id: profile.id,
    name: profile.name,
    targetCalories: String(profile.targetCalories),
    corridor: String(profile.corridor),
    color: profile.color,
    portion: profile.portion ?? '',
    sharedPlanWith: profile.sharedPlanWith ?? '',
    goalProtein: fieldText(profile.goalProtein),
    goalFat: fieldText(profile.goalFat),
    goalCarbs: fieldText(profile.goalCarbs),
    mealIds: profile.mealIds,
    withSnack: profile.withSnack,
  }
}

export function ProfilesSheet({
  profiles,
  meals,
  familyId,
  onClose,
}: {
  profiles: ReadonlyArray<AppProfile>
  meals: ReadonlyArray<Meal>
  familyId: string
  onClose: () => void
}) {
  const db = usePowerSync()
  const messages = useMessages()
  const t = messages.profiles
  const [draft, setDraft] = useState<ProfileDraft | null>(
    profiles.length ? null : draftOf(null),
  )
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const patch = (part: Partial<ProfileDraft>) =>
    setDraft((current) => (current ? { ...current, ...part } : current))

  const save = async () => {
    if (!draft) return
    const checked = validateProfile(draft, profiles)
    if ('error' in checked) {
      setError(checked.error)
      return
    }
    setBusy(true)
    setError(null)
    try {
      if (draft.id) await updateProfile(db, draft.id, checked.input)
      else await insertProfile(db, familyId, checked.input)
      if (profiles.length === 0) onClose()
      else setDraft(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!draft?.id) return
    if (profiles.length === 1) {
      setError(t.lastOne)
      return
    }
    const profile = profiles.find((p) => p.id === draft.id)
    if (!window.confirm(t.deleteConfirm(profile?.name ?? ''))) {
      return
    }
    setBusy(true)
    try {
      await deleteProfile(db, draft.id)
      setDraft(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(false)
    }
  }

  if (!draft) {
    const initial = profileInitials(profiles)
    return (
      <Sheet title={t.title} onClose={onClose}>
        <ul className="m-0 list-none p-0">
          {profiles.map((profile) => (
            <li
              key={profile.id}
              className="flex items-center gap-2.5 border-b border-line py-2.5 last:border-b-0"
            >
              <Avatar letter={initial(profile)} color={profile.color} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm">{profile.name}</span>
                <span className="mt-0.5 block text-xs text-muted">
                  {t.corridor(profile.targetCalories, profile.corridor)}
                  {profile.portion ? t.portion(profile.portion) : ''}
                  {profile.sharedPlanWith ? t.shared : ''}
                  {profile.sharedPlanWith || profile.withSnack ? '' : t.noSnack}
                  {profile.mealIds ? t.poolSize(profile.mealIds.length) : ''}
                </span>
              </span>
              <LinkButton onClick={() => setDraft(draftOf(profile))}>
                {t.change}
              </LinkButton>
            </li>
          ))}
        </ul>
        {error ? <Warn>{error}</Warn> : null}
        <div className="mt-3">
          <Button
            block
            variant="primary"
            onClick={() => setDraft(draftOf(null))}
          >
            <Plus aria-hidden size={18} weight="bold" />
            {t.add}
          </Button>
        </div>
      </Sheet>
    )
  }

  const owners = profiles.filter((p) => p.id !== draft.id && !p.sharedPlanWith)

  return (
    <Sheet title={draft.id ? t.edit : t.create} onClose={onClose}>
      <Field
        label={t.name}
        value={draft.name}
        placeholder={t.namePlaceholder}
        onChange={(e) => patch({ name: e.target.value })}
      />

      <div className="flex gap-2 [&>*]:flex-1">
        <Field
          label={t.target}
          type="number"
          min={1}
          step={10}
          value={draft.targetCalories}
          onChange={(e) => patch({ targetCalories: e.target.value })}
        />
        <Field
          label={t.corridorField}
          type="number"
          min={0}
          step={10}
          value={draft.corridor}
          onChange={(e) => patch({ corridor: e.target.value })}
        />
      </div>

      <div className="mb-2.5">
        <span className="block text-sm font-medium text-muted">{t.color}</span>
        <div className="mb-0.5 mt-1 flex gap-3">
          {PROFILE_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={t.colorOption(color)}
              aria-pressed={draft.color === color}
              onClick={() => patch({ color })}
              style={{ '--swatch-color': color } as CSSProperties}
              className={`h-8 w-8 cursor-pointer rounded-full border-0 bg-swatch p-0 motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-spring motion-safe:hover:scale-110 motion-safe:active:scale-90 ${
                draft.color === color
                  ? 'scale-110 outline-2 outline-offset-2 outline-swatch'
                  : ''
              }`}
            />
          ))}
        </div>
      </div>

      <SelectField
        label={t.portionField}
        value={draft.portion}
        onChange={(e) =>
          patch({ portion: e.target.value as '' | PortionLetter })
        }
      >
        <option value="">{t.noPortion}</option>
        <option value="Ж">Ж</option>
        <option value="Ч">Ч</option>
      </SelectField>

      <SelectField
        label={t.sharedWith}
        value={draft.sharedPlanWith}
        onChange={(e) => patch({ sharedPlanWith: e.target.value })}
      >
        <option value="">{t.ownPlan}</option>
        {owners.map((owner) => (
          <option key={owner.id} value={owner.id}>
            {owner.name}
          </option>
        ))}
      </SelectField>
      <Hint>{t.sharedHint}</Hint>

      {draft.sharedPlanWith ? null : (
        <SelectField
          label={t.snack}
          value={draft.withSnack ? 'daily' : 'none'}
          onChange={(e) => patch({ withSnack: e.target.value === 'daily' })}
        >
          <option value="daily">{t.snackDaily}</option>
          <option value="none">{t.snackNone}</option>
        </SelectField>
      )}

      <div className="flex gap-2 [&>*]:flex-1">
        <Field
          label={messages.common.macroFields.protein}
          type="number"
          min={0}
          step="0.1"
          placeholder="—"
          value={draft.goalProtein}
          onChange={(e) => patch({ goalProtein: e.target.value })}
        />
        <Field
          label={messages.common.macroFields.fat}
          type="number"
          min={0}
          step="0.1"
          placeholder="—"
          value={draft.goalFat}
          onChange={(e) => patch({ goalFat: e.target.value })}
        />
        <Field
          label={messages.common.macroFields.carbs}
          type="number"
          min={0}
          step="0.1"
          placeholder="—"
          value={draft.goalCarbs}
          onChange={(e) => patch({ goalCarbs: e.target.value })}
        />
      </div>

      <div className="mb-2.5">
        <span className="block text-sm font-medium text-muted">{t.pool}</span>
        <label className="mt-1 flex items-center gap-2 text-sm text-content">
          <input
            type="checkbox"
            className="m-0 w-auto accent-accent"
            checked={draft.mealIds === null}
            onChange={(e) =>
              patch({
                mealIds: e.target.checked ? null : meals.map((m) => m.id),
              })
            }
          />
          {t.wholePool}
        </label>
        {draft.mealIds !== null ? (
          <div className="mt-2 max-h-48 overflow-y-auto rounded-2xl border border-line px-2.5 py-1">
            {meals.length === 0 ? <Hint>{t.emptyPool}</Hint> : null}
            {meals.map((meal) => {
              const on = draft.mealIds?.includes(meal.id) ?? false
              return (
                <label
                  key={meal.id}
                  className="flex items-center gap-2 border-b border-line py-1.5 text-sm text-content last:border-b-0"
                >
                  <input
                    type="checkbox"
                    className="m-0 w-auto accent-accent"
                    checked={on}
                    onChange={(e) =>
                      patch({
                        mealIds: e.target.checked
                          ? [...(draft.mealIds ?? []), meal.id]
                          : (draft.mealIds ?? []).filter(
                              (id) => id !== meal.id,
                            ),
                      })
                    }
                  />
                  <span className="min-w-0 flex-1">{meal.name}</span>
                  <Tag>{messages.common.mealType[meal.type]}</Tag>
                  <span className="whitespace-nowrap text-xs text-muted">
                    {formatMealCalories(meal, messages.common.kcalUnit)}
                  </span>
                </label>
              )
            })}
          </div>
        ) : null}
      </div>

      {error ? <Warn>{error}</Warn> : null}

      <div className="mt-3.5 flex flex-wrap gap-2">
        <Button variant="primary" disabled={busy} onClick={() => void save()}>
          {messages.common.save}
        </Button>
        {profiles.length ? (
          <Button disabled={busy} onClick={() => setDraft(null)}>
            {messages.common.cancel}
          </Button>
        ) : null}
        {draft.id ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void remove()}
            className="ml-auto cursor-pointer rounded-full border border-warning bg-transparent px-5 py-3 text-sm font-medium text-warning motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-spring motion-safe:active:scale-97 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {messages.common.delete}
          </button>
        ) : null}
      </div>
    </Sheet>
  )
}
