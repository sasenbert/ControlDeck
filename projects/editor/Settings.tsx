import { useState } from 'react'
import { Button, ColorPicker, Flex, Input, Progress, Segmented, Switch, Tabs, Typography } from 'antd'
import { send, t, type Preferences, type Status } from './bridge'
import { Icon } from './Icon'
import './settings.css'

const { Text, Title } = Typography
const mb = (bytes: number) => (bytes / 1e6).toLocaleString(undefined, {maximumFractionDigits: 2})

export function Updates({status}: {status: Status}) {
  const transfer = status.download
  const percent = transfer && transfer.total > 0 ? Math.floor(100 * transfer.bytes / transfer.total) : 0
  return <Flex align="center" gap={12} wrap className="update-status">
    <Flex align="center" gap={10} role="status" wrap>
      <Text>{status.status}</Text>
      {transfer && <>
        <Progress percent={percent} size="small" showInfo={false} style={{width: 108}}/>
        <Text type="secondary">{t('update.transfer').replace('{0}', String(percent))
          .replace('{1}',mb(transfer.bytes)).replace('{2}',mb(transfer.total)).replace('{3}',mb(transfer.bytesPerSecond))}</Text>
      </>}
    </Flex>
    {status.hasUpdate && <Button type="primary" disabled={status.isBusy} icon={<Icon name="Download"/>}
      onClick={() => send('install')}>{t('update.install')}</Button>}
  </Flex>
}

type ToggleField = 'reduceMotion' | 'alwaysShowScrollbars' | 'checkUpdates' | 'autostart' | 'automaticObs'
type Setting = ToggleField | 'light' | 'accentHex' | 'port' | 'password' | 'clearPassword'

function change(field: Setting, value: string | boolean) {
  send('setting', {field, value})
}

function Toggle({field, prefs, label, hint}: {
  field: ToggleField; prefs: Preferences; label: string; hint?: string
}) {
  return <Flex align="center" justify="space-between" gap={18} className="setting-row">
    <label htmlFor={field}>
      <Text>{t(label)}</Text>
      {hint && <Text type="secondary">{t(hint)}</Text>}
    </label>
    <Switch id={field} checked={prefs[field]} onChange={value => change(field, value)}/>
  </Flex>
}

function ObsInput({field, value, label, placeholder}: {
  field: 'port' | 'password'; value: string; label: string; placeholder?: string
}) {
  const [input, edit] = useState<string | null>(null)
  const secret = field === 'password'
  const invalid = !secret && input !== null && (!/^\d+$/.test(input) || Number(input) < 1 || Number(input) > 65535)
  return <Flex vertical gap={6}>
    <label htmlFor={field}>{t(label)}</label>
    <Input id={field} type={secret ? 'password' : 'text'} autoComplete={secret ? 'new-password' : 'off'}
      inputMode={secret ? 'text' : 'numeric'} aria-invalid={invalid} value={input ?? value}
      maxLength={secret ? 256 : 5} placeholder={placeholder} status={invalid ? 'error' : undefined}
      onChange={event => edit(event.target.value)}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing) return
        if (event.key === 'Escape') edit(null)
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
      onBlur={() => {
        if (invalid) return
        if (input && input !== value) change(field, input)
        edit(null)
      }}/>
    {invalid && <Text type="danger" role="alert">{t('error.obsPort')}</Text>}
    {secret && <Text type="secondary">{t('settings.passwordHint')}</Text>}
  </Flex>
}

function Appearance({prefs, defaultAccent}: {prefs: Preferences; defaultAccent: string}) {
  const presets = [defaultAccent, '#77AEFF', '#A78BFA', '#F494BD', '#FF956C', '#E7C458']
  return <>
    <Flex className="setting-row" align="center" justify="space-between" gap={16}>
      <Text>{t('settings.theme')}</Text>
      <Segmented aria-label={t('settings.theme')} value={prefs.light ? 'light' : 'dark'}
        onChange={value => change('light', value === 'light')} options={[
          {label:t('app.dark'), value:'dark', icon:<Icon name="Moon"/>},
          {label:t('app.light'), value:'light', icon:<Icon name="WeatherSunny"/>}
        ]}/>
    </Flex>
    <Flex className="setting-row" align="center" justify="space-between" gap={16} wrap>
      <Text>{t('app.accent')}</Text>
      <Flex gap={8} align="center" wrap>
        <ColorPicker value={prefs.accentHex} disabledAlpha disabledFormat format="hex" showText
          aria-label={t('app.accentHex')} presets={[{label:t('app.accent'), colors:presets}]}
          onChangeComplete={color => change('accentHex', color.toHexString())}/>
        <Button type="text" title={t('app.accentReset')} aria-label={t('app.accentReset')}
          icon={<Icon name="ArrowClockwise"/>} onClick={() => change('accentHex', defaultAccent)}/>
      </Flex>
    </Flex>
    <Toggle field="reduceMotion" prefs={prefs} label="settings.motion" hint="settings.motionHint"/>
    <Toggle field="alwaysShowScrollbars" prefs={prefs} label="settings.scrollbars" hint="settings.scrollHint"/>
  </>
}

function Integrations({prefs, status}: {prefs: Preferences; status: Status}) {
  const discord = status.discord
  return <>
    <section className="setting-row">
      <Flex gap={9} align="center"><Icon name="Discord"/><Text strong>{t('categories.discord')}</Text></Flex>
      <Flex align="center" gap={16} justify="space-between" wrap>
        <Text type="secondary" role="status">{status.discordBusy ? t('discord.wait') : discord.account
          ? t('discord.connected').replace('{0}', discord.account) : discord.message ?? t('discord.details')}</Text>
        <Flex gap={8}>
          {status.discordBusy ? <Button onClick={() => send('discordCancel')}>{t('app.cancel')}</Button> : <>
            {!discord.account && <Button type="primary" onClick={() => send('discordConnect')}>{t('discord.connect')}</Button>}
            {discord.linked && <Button onClick={() => send('discordDisconnect')}>{t('discord.disconnect')}</Button>}
          </>}
        </Flex>
      </Flex>
    </section>
    <section className="setting-row">
      <Flex gap={9} align="center"><Icon name="ObsStudio"/><Text strong>{t('categories.obs')}</Text></Flex>
      <Toggle field="automaticObs" prefs={prefs} label="obs.automatic"/>
      {prefs.automaticObs ? <Flex gap={16} align="center" justify="space-between">
        <Text type="secondary" role="status">{prefs.obsMessage}</Text>
        <Button onClick={() => send('setup')}>{t('obs.setup')}</Button>
      </Flex> : <>
        <div className="obs-fields">
          <ObsInput field="port" value={prefs.port} label="settings.obsPort"/>
          <ObsInput field="password" value="" label="settings.obsPassword"
            placeholder={prefs.hasPassword ? t('settings.keepPassword') : ''}/>
        </div>
        {prefs.hasPassword && <Button danger type="text" icon={<Icon name="Trash2"/>}
          onClick={() => change('clearPassword',true)}>{t('settings.clearPassword')}</Button>}
      </>}
    </section>
    <section className="setting-row">
      <Flex gap={9} align="center"><Icon name="Spotify"/><Text strong>{t('categories.spotify')}</Text></Flex>
      <Text type="secondary">{t('settings.spotify')}</Text>
    </section>
  </>
}

export function Settings({prefs, status, defaultAccent}: {
  prefs: Preferences; status: Status; defaultAccent: string
}) {
  return <main className="scroll management">
    <div className="management-content">
      <Flex justify="space-between" align="center" gap={16}>
        <Title level={4}>{t('app.settings')}</Title>
        <Flex align="center" gap={6} ><Icon name="Checkmark"/><Text type="secondary">{t('settings.auto')}</Text></Flex>
      </Flex>
      <Tabs destroyOnHidden items={[
        {key:'general', label:t('settings.general'), icon:<Icon name="Settings"/>, children:<>
          <Toggle field="autostart" prefs={prefs} label="settings.autostart"/>
          <Toggle field="checkUpdates" prefs={prefs} label="settings.checkUpdates" hint="settings.checkHint"/>
        </>},
        {key:'appearance', label:t('app.appearance'), icon:<Icon name="Palette"/>,
          children:<Appearance prefs={prefs} defaultAccent={defaultAccent}/>},
        {key:'integrations', label:t('settings.integrations'), icon:<Icon name="SpeakerSettings"/>,
          children:<Integrations prefs={prefs} status={status}/>},
        {key:'updates', label:t('update.title'), icon:<Icon name="Download"/>, children:<>
          <Flex className="setting-row" justify="space-between" align="center">
            <Text>{t('settings.version')} · {prefs.version}</Text>
            <Button disabled={status.isBusy} onClick={() => send('check')}>{t('update.check')}</Button>
          </Flex>
          <Updates status={status}/>
        </>}
      ]}/>
    </div>
  </main>
}
