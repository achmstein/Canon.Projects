import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus } from 'lucide-react'
import { toast } from '@/lib/toast'
import { CreateUserCommand, ResetPasswordRequest, UpdateUserRequest, type UserDto } from '@/web-api-client'
import { usersApi } from '@/lib/api'
import { problemOf } from '@/lib/handle-server-error'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldError, FieldGroup, FieldLabel, FieldSeparator } from '@/components/ui/field'
import { WithInfo } from '@/components/info-tip'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Spinner } from '@/components/ui/spinner'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { OptionSelect } from '@/components/option-select'
import { StatusBadge } from '@/components/status-badge'
import { useEngineers } from '@/lib/queries'

const ROLES = ['Admin', 'Editor', 'Viewer']

export function Users() {
  const { t } = useTranslation()
  const users = useQuery({ queryKey: ['users'], queryFn: () => usersApi.getUsers() })
  const [editing, setEditing] = useState<UserDto | 'new'>()
  const engineers = useEngineers().data ?? []
  const engineerName = (id: string) => engineers.find((e) => e.id === id)?.name ?? ''

  return (
    <div className='space-y-3'>
      <Button onClick={() => setEditing('new')}>
        <Plus />
        {t('users.new')}
      </Button>
      <ul className='divide-y divide-border/70 overflow-hidden rounded-2xl border bg-card'>
        {(users.data ?? []).map((u) => (
          <li key={u.id} className='flex items-center gap-3 px-4 py-3'>
            <div className='min-w-0 flex-1'>
              <div className='flex flex-wrap items-center gap-2'>
                <span className='truncate font-medium'>{u.displayName || u.userName}</span>
                {!u.isActive && <StatusBadge tone='neutral'>{t('common.inactive')}</StatusBadge>}
                {u.isLockedOut && <StatusBadge tone='problem'>{t('users.locked')}</StatusBadge>}
              </div>
              <div className='text-xs text-muted-foreground'>
                <span dir='ltr'>{u.userName}</span> · {t(`role.${u.role}`)}
                {u.engineerId && <> · {t('users.onlySitesOf', { name: engineerName(u.engineerId) })}</>}
              </div>
            </div>
            <Button variant='ghost' size='icon' aria-label={t('common.edit')} onClick={() => setEditing(u)}>
              <Pencil />
            </Button>
          </li>
        ))}
      </ul>
      {editing === 'new' && <NewUser onClose={() => setEditing(undefined)} />}
      {editing && editing !== 'new' && <EditUser user={editing} onClose={() => setEditing(undefined)} />}
    </div>
  )
}

function NewUser({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [userName, setUserName] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [role, setRole] = useState('Editor')
  const [engineerId, setEngineerId] = useState<string>()
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string[]>>({})

  const save = useMutation({
    mutationFn: () => usersApi.createUser(new CreateUserCommand({ userName, displayName, role, password, engineerId: role === 'Admin' ? undefined : engineerId })),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success(t('users.created'))
      onClose()
    },
    onError: (err) => setErrors(problemOf(err)?.errors ?? {}),
  })

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className='sm:max-w-sm'>
        <DialogHeader>
          <DialogTitle>{t('users.new')}</DialogTitle>
        </DialogHeader>
        <form
          id='user-form'
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate()
          }}
        >
          <FieldGroup className='gap-4'>
            <Field>
              <FieldLabel htmlFor='u-name'>{t('auth.userName')}</FieldLabel>
              <Input id='u-name' dir='ltr' className='rtl:text-right' required autoComplete='off' value={userName} onChange={(e) => setUserName(e.target.value)} />
              {errors.userName && <FieldError>{errors.userName.join(' ')}</FieldError>}
            </Field>
            <Field>
              <FieldLabel htmlFor='u-display'>{t('users.displayName')}</FieldLabel>
              <Input id='u-display' required value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </Field>
            <Field>
              <WithInfo info={<RolesInfo />}>
                <FieldLabel htmlFor='u-role'>{t('users.role')}</FieldLabel>
              </WithInfo>
              <OptionSelect id='u-role' value={role} onChange={(v) => setRole(v ?? 'Editor')} options={ROLES.map((r) => ({ value: r, label: t(`role.${r}`) }))} />
            </Field>
            {role !== 'Admin' && <SitesField id='u-sites' value={engineerId} onChange={setEngineerId} />}
            <Field>
              <WithInfo info={t('users.firstPasswordHint')}><FieldLabel htmlFor='u-pass'>{t('users.firstPassword')}</FieldLabel></WithInfo>
              <Input id='u-pass' dir='ltr' className='rtl:text-right' required autoComplete='new-password' value={password} onChange={(e) => setPassword(e.target.value)} />
              {errors.password && <FieldError>{errors.password.join(' ')}</FieldError>}
            </Field>
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type='submit' form='user-form' disabled={save.isPending}>
            {save.isPending && <Spinner />}
            {t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function EditUser({ user, onClose }: { user: UserDto; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [displayName, setDisplayName] = useState(user.displayName)
  const [role, setRole] = useState(user.role)
  const [isActive, setIsActive] = useState(user.isActive)
  const [engineerId, setEngineerId] = useState(user.engineerId ?? undefined)
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string[]>>({})

  const save = useMutation({
    mutationFn: async () => {
      await usersApi.updateUser(user.id, new UpdateUserRequest({ displayName, role, isActive, engineerId: role === 'Admin' ? undefined : engineerId }))
      if (password) await usersApi.resetUserPassword(user.id, new ResetPasswordRequest({ password }))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success(t('common.saved'))
      onClose()
    },
    onError: (err) => setErrors(problemOf(err)?.errors ?? {}),
  })

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className='sm:max-w-sm'>
        <DialogHeader>
          <DialogTitle>
            <bdi dir='ltr'>{user.userName}</bdi>
          </DialogTitle>
        </DialogHeader>
        <form
          id='edit-user-form'
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate()
          }}
        >
          <FieldGroup className='gap-4'>
            <Field>
              <FieldLabel htmlFor='eu-display'>{t('users.displayName')}</FieldLabel>
              <Input id='eu-display' required value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </Field>
            <Field>
              <WithInfo info={<RolesInfo />}>
                <FieldLabel htmlFor='eu-role'>{t('users.role')}</FieldLabel>
              </WithInfo>
              <OptionSelect id='eu-role' value={role} onChange={(v) => setRole(v ?? role)} options={ROLES.map((r) => ({ value: r, label: t(`role.${r}`) }))} />
            </Field>
            {role !== 'Admin' && <SitesField id='eu-sites' value={engineerId} onChange={setEngineerId} />}
            <Label className='flex items-center justify-between gap-3'>
              {t('common.active')}
              <ToggleSwitch checked={isActive} onCheckedChange={setIsActive} />
            </Label>
            <FieldSeparator />
            <Field>
              <FieldLabel htmlFor='eu-pass'>{t('users.resetPassword')}</FieldLabel>
              <Input id='eu-pass' dir='ltr' className='rtl:text-right' autoComplete='new-password' placeholder={t('users.resetHint')} value={password} onChange={(e) => setPassword(e.target.value)} />
              {errors.password && <FieldError>{errors.password.join(' ')}</FieldError>}
            </Field>
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type='submit' form='edit-user-form' disabled={save.isPending}>
            {save.isPending && <Spinner />}
            {t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** What each role may do, side by side, for choosing one. */
function RolesInfo() {
  const { t } = useTranslation()
  return ROLES.map((r) => (
    <p key={r}>
      <span className='font-semibold'>{t(`role.${r}`)}:</span> {t(`roleHint.${r}`)}
    </p>
  ))
}

/**
 * Which sites the account sees: all of them, or only one engineer's. Its role still decides
 * whether it can change them, so "view only" and "view and edit" are both one choice away.
 */
function SitesField({ id, value, onChange }: { id: string; value?: string; onChange: (id?: string) => void }) {
  const { t } = useTranslation()
  const engineers = useEngineers().data ?? []
  return (
    <Field>
      <WithInfo info={t(value ? 'users.sitesOfHint' : 'users.allSitesHint')}>
        <FieldLabel htmlFor={id}>{t('users.sites')}</FieldLabel>
      </WithInfo>
      <OptionSelect
        id={id}
        value={value ?? 'all'}
        onChange={(v) => onChange(!v || v === 'all' ? undefined : v)}
        options={[{ value: 'all', label: t('users.allSites') }, ...engineers.map((e) => ({ value: e.id, label: t('users.sitesOf', { name: e.name }) }))]}
      />
    </Field>
  )
}
