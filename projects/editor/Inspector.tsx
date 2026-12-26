import { Button, Flex, Input, Select, Slider, Typography } from 'antd'
import { edit, send, t, type Choice, type Deck, type Tile } from './bridge'
import { ColorButton, Icon, IconPicker } from './Icon'
import './inspector.css'

function Argument({d, tile, connected}: {d: Deck; tile: Tile; connected: boolean}) {
  const volume = tile.actionId === 'audio.set' || tile.actionId === 'discord.volumeSet'
  const timer = tile.actionId === 'spotify.sleep'
  const field = {
    value: d.argument, onBlur: () => send('commit'), maxLength: 2048,
    placeholder: d.discordChannel ? 'https://discord.com/channels/…' : d.argumentHint,
    status: d.setupError ? 'error' as const : undefined,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => edit('argument', event.target.value)
  }
  return <Flex align="end" wrap gap={8}>
    <label className="key-field">
      {d.argumentHint}
      {d.multiline ? <Input.TextArea {...field} autoSize={{minRows: 2, maxRows: 5}}/> :
        <Input {...field} type={volume || timer ? 'number' : 'text'} min={0} max={timer ? 1440 : 100}
          onPressEnter={event => event.currentTarget.blur()}/>}
    </label>
    {volume && <Slider className="volume-slider" min={0} max={100} ariaLabelForHandle={d.argumentHint}
      value={Number(d.argument) || 0} onChange={value => edit('argument',String(value))}/>}
    {d.discordChannel && <Button type="primary" disabled={!connected} title={connected ? undefined : t('discord.required')}
      icon={<Icon name="Chat"/>} onClick={() => send('discordChannel')}>
      {t(d.argument ? 'discord.changeChannel' : 'discord.chooseChannel')}
    </Button>}
    {d.canBrowseFile && <Button onClick={() => send('file')}>{t('deck.selectFile')}</Button>}
    {d.canBrowseFolder && <Button onClick={() => send('folder')}>{t('deck.selectFolder')}</Button>}
  </Flex>
}

export function Inspector({d, icons, connected, open}: {d: Deck; icons: Choice[]; connected: boolean; open: () => void}) {
  const tile = d.tiles.find(item => item.selected)
  if (!tile) return null
  return <section className="inspector" aria-label={t('deck.keySettings')} key={d.pageId + ':' + d.index}>
    <Flex align="center" gap={10} wrap>
      <Typography.Text type="secondary">{t('deck.key').replace('{0}', String(d.index+1))}</Typography.Text>
      <Typography.Text strong ellipsis className="key-title">{tile.hasContent ? d.keyTitle : t('deck.empty')}</Typography.Text>
      {!tile.hasContent && <Button type="primary" onClick={() => document.getElementById('action-search')?.focus()}
        icon={<Icon name="Plus"/>}>{t('deck.chooseAction')}</Button>}
      {d.hasObsOptions && <Button onClick={() => send('obs')}>{t('obs.configure')}</Button>}
      {tile.canRun && <Button disabled={tile.requiresDiscord && !connected} onClick={() => send('runTile',d.pageId,d.index)}
        icon={<Icon name="Play"/>}>{t('deck.run')}</Button>}
      {(d.canClear || d.canApply) && <Button type="text" danger title={t('deck.clear')} aria-label={t('deck.clear')}
        onClick={() => send('clear')} icon={<Icon name="Trash2"/>}/>}
    </Flex>
    {!tile.hasContent ? <Typography.Text type="secondary">{t('deck.assignHint')}</Typography.Text> :
      <Flex align="end" gap={8} wrap>
        <label className="key-field">
          {t('deck.label')}
          <Input maxLength={40} value={d.label} onChange={event => edit('label',event.target.value)}
            onBlur={() => send('commit')} onPressEnter={event => event.currentTarget.blur()}/>
        </label>
        <div className="key-field">
          {t('deck.icon')}
          <IconPicker deck={d} icons={icons} tile={tile}/>
        </div>
        <Button aria-label={t('deck.importIcon')} title={t('deck.importIcon')} onClick={() => send('import')}
          icon={<Icon name="FolderOpen"/>}/>
        <ColorButton label={t('deck.color')} value={d.color} change={value => edit('color',value)}/>
      </Flex>}
    {d.hasNavigationTarget && <Flex align="end" gap={8}>
      <div className="key-field">
        {d.navigationTargetLabel}
        <Select value={d.argument || undefined} aria-label={d.navigationTargetLabel} placeholder="—"
          onChange={value => send('target',value)} options={d.navigationTargets.map(item => ({value:item.id,label:item.name}))}/>
      </div>
      {d.canOpenFolder && <Button onClick={open}>{t('nav.openFolder')}</Button>}
    </Flex>}
    {d.hasArgument && <Argument d={d} tile={tile} connected={connected}/>}
    {d.setupError && <Typography.Text type="warning" role="status">{d.setupError}</Typography.Text>}
    {d.editStatus && <Typography.Text role="status">{d.editStatus}</Typography.Text>}
  </section>
}
