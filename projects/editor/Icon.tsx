import { Button, ColorPicker, Flex, Input, Popover, Slider, Typography } from 'antd'
import { useState } from 'react'
import { send, t, type Choice, type Deck, type Tile } from './bridge'
import icons from './build/icons.json'

const masks = new Map(Object.entries(icons).map(([id, svg]) =>
  [id, 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")']))

export function Icon({name, color}: {name: string | null; color?: string | null}) {
  return <i className="icon" aria-hidden="true" style={{maskImage: masks.get(name ?? '') ?? masks.get('Grid'), color: color ?? undefined}}/>
}

export function ColorButton({label, value, disabled, change}: {
  label: string; value: string; disabled?: boolean; change: (hex: string) => void
}) {
  return <ColorPicker disabledAlpha disabled={disabled} value={value}
    aria-label={label} onChangeComplete={color => change(color.toHexString())}/>
}

function Symbols({deck, icons, tile}: {deck: Deck; icons: Choice[]; tile: Tile}) {
  const [query, search] = useState('')
  const [size, setSize] = useState(deck.iconSize)
  const term = query.trim().toLowerCase()
  const matches = icons.filter(item => item.id && (item.name + ' ' + item.id).toLowerCase().includes(term))
  return <Flex vertical gap={10} className="key-symbols">
    <Input autoFocus allowClear value={query} prefix={<Icon name="Search"/>}
      placeholder={t('deck.iconSearch')} aria-label={t('deck.iconSearch')} onChange={event => search(event.target.value)}/>
    <Button type={deck.icon === '' ? 'primary' : 'default'} aria-pressed={deck.icon === ''}
      onClick={() => send('icon','')}>{t('deck.iconAutomatic')}</Button>
    <div key={term} className="symbol-grid scroll">
      {matches.map(item => <Button key={item.id} title={item.name} aria-label={item.name}
        type={item.id === deck.icon ? 'primary' : 'text'} aria-pressed={item.id === deck.icon}
        icon={<Icon name={item.id}/>} onClick={() => send('icon',item.id)}/>)}
      {!matches.length && <Typography.Text type="secondary">{t('deck.noIcons')}</Typography.Text>}
    </div>
    <Flex align="center" gap={8}>
      <div className="key-field">
        <span>{t('deck.iconSize')} · {size}%</span>
        <Slider min={60} max={160} step={5} value={size} ariaLabelForHandle={t('deck.iconSize')}
          onChange={setSize} onChangeComplete={value => send('iconSize',value)}/>
      </div>
      <ColorButton label={t('deck.iconColor')} disabled={!!tile.image} value={deck.iconColor || '#ffffff'}
        change={value => send('iconColor',value)}/>
      <Button disabled={!deck.iconColor} onClick={() => send('iconColor','')} title={t('deck.iconReset')}
        aria-label={t('deck.iconReset')} icon={<Icon name="ArrowClockwise"/>}/>
    </Flex>
  </Flex>
}

export function IconPicker({deck, icons, tile}: {deck: Deck; icons: Choice[]; tile: Tile}) {
  const selected = icons.find(item => (item.id ?? '') === deck.icon)
  return <Popover trigger="click" placement="top" destroyOnHidden content={<Symbols deck={deck} icons={icons} tile={tile}/>}>
    <Button className="key-symbol" aria-label={t('deck.icon')}>
      {tile.image ? <img src={'data:image/png;base64,' + tile.image} alt=""/> : <Icon name={tile.symbol}/>}
      <span>{selected?.name ?? t('deck.icon')}</span>
      <Icon name="ChevronDown"/>
    </Button>
  </Popover>
}
