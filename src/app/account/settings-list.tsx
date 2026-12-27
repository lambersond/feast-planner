'use client'

import { AccountProfile } from './account-profile'
import { SETTING_ICONS, SETTING_LABELS } from './constants'
import { HouseholdSection } from './household-section'
import { InstallAppSection } from './install-app-section'
import { MealReminderSetting } from './meal-reminder-setting'
import { SettingRow } from './setting-row'
import { SettingsGroup } from './settings-group'
import { SupportSection } from './support-section'
import { useAccountProfile } from './use-account-profile'
import { useAccountSupport } from './use-account-support'
import { useMealReminder } from './use-meal-reminder'
import { useOpenSetting } from './use-open-setting'
import {
  deviceValue,
  hiddenSettings,
  householdValue,
  installValue,
  reminderValue,
  supportValue,
  visibleGroups,
} from './utils'
import { Drawer } from '@/components/common'
import { useInstallState } from '@/components/install-app/install-state'
import { PushControls } from '@/components/push'
import { BookmarkletSetup } from '@/components/recipe/bookmarklet'
import { useHouseholdState } from '@/hooks/household-state'
import type {
  RowValue,
  SettingBodies,
  SettingKey,
  SettingsListProps,
} from './types'

/**
 * The person's account: who they are, then their settings in groups, each
 * a row saying what it's set to, which opens it in a drawer. Each setting's
 * state is had once here, for its row and its drawer alike, so a change in
 * the drawer shows on the row at once.
 */
export function SettingsList({
  push,
  support: supportOffered,
}: Readonly<SettingsListProps>) {
  const profile = useAccountProfile()
  const household = useHouseholdState()
  const reminder = useMealReminder()
  const install = useInstallState()
  const support = useAccountSupport(supportOffered)
  // Support goes once the server says it can't be paid, as when its keys
  // are taken away
  const hidden = hiddenSettings({
    push: push !== undefined,
    support: supportOffered && support.support?.available !== false,
  })
  const { open, openSetting, switchTo, close, rowRef } = useOpenSetting(hidden)
  const groups = visibleGroups(hidden)

  const values: Record<SettingKey, RowValue | undefined> = {
    household: householdValue(household),
    reminder: reminderValue(reminder.shown),
    device: push && deviceValue(push.state),
    install: installValue(install),
    save: undefined,
    support: supportValue(support.support),
  }

  const bodies: SettingBodies = {
    household: <HouseholdSection loaded={household} />,
    reminder: (
      <MealReminderSetting
        reminder={reminder}
        push={push?.state ?? 'unavailable'}
        onTurnOn={push && (() => switchTo('device'))}
      />
    ),
    device: push && <PushControls push={push} />,
    install: <InstallAppSection state={install} />,
    save: <BookmarkletSetup headingLevel={3} />,
    support: <SupportSection {...support} />,
  }

  return (
    <div className='flex w-full max-w-xl flex-col gap-6 pt-8'>
      <h1 className='font-display text-3xl'>Your account</h1>
      <AccountProfile profile={profile} />
      {groups.map(({ name, keys, link }) => (
        <SettingsGroup key={name} name={name}>
          {keys.map(key => (
            <SettingRow
              key={key}
              label={SETTING_LABELS[key]}
              icon={SETTING_ICONS[key]}
              // Support's heart, in the primary color, as in the footer
              accent={key === 'support'}
              value={values[key]}
              onOpen={() => openSetting(key)}
              rowRef={rowRef(key)}
            />
          ))}
          {link && (
            <SettingRow href={link.href} label={link.label} icon={link.icon} />
          )}
        </SettingsGroup>
      ))}
      {/* Drawn afresh for each setting, so focus moves into a new one */}
      <Drawer
        key={open}
        isOpen={open !== undefined}
        title={open ? SETTING_LABELS[open] : ''}
        onClose={close}
      >
        {open && bodies[open]}
      </Drawer>
    </div>
  )
}
