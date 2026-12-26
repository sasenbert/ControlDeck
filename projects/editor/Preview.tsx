import { Button, ConfigProvider, Dropdown, Flex, Select, theme } from 'antd'
import { memo, useState, useSyncExternalStore } from 'react'
import { beginDrag } from './drag'
import { send, t, type Deck, type Song, type PhonePreview } from './bridge'
import { Icon } from './Icon'
import { graphiteAlgorithm } from './theme'
import { geometry, Monitor, sampleDisplay } from './PhonePreview'
import './preview.css'

const compact = matchMedia('(min-width: 741px) and (max-width: 940px), (max-width: 580px)')
function subscribe(listener: () => void) {
  compact.addEventListener('change', listener)
  return () => compact.removeEventListener('change', listener)
}

export function Preview({deck, song, preview, connected}: {connected: boolean; preview: PhonePreview; deck: Deck; song: Song | null}) {
  const [device, chooseDevice] = useState('')
  const [sample, setSample] = useState(sampleDisplay)
  const phone = preview.phones.find(p => p.id === device) ?? preview.phones[0]
  const narrow = useSyncExternalStore(subscribe, () => compact.matches)
  const display = phone?.display ?? (narrow && !sample.portrait ? {...sample, width: 480, height: 260} : sample)
  const layout = geometry(display, deck.columns, deck.tilesPerScreen)
  const {columns} = layout
  const ratio = display.width / display.height
  return <>
    <Flex className="phone-choice" align="center" justify="center" gap={8}>
      <Icon name="Monitor"/>
      {phone ? preview.phones.length === 1 ? phone.name :
        <Select value={phone.id} aria-label={t('deck.previewDevice')} onChange={chooseDevice}
          options={preview.phones.map(p => ({value:p.id,label:p.name}))}/> : <>
        {t('deck.previewSample')}
        <Select aria-label={t('monitor.position')} value={sample.position} onChange={position => setSample({...sample,position})}
          options={['AUTO','TOP','BOTTOM','LEFT','RIGHT','OFF'].map(value => ({value,label:t('monitor.'+value.toLowerCase())}))}/>
        <Button type="text" title={t('rotation.title')} aria-label={t('rotation.title')} onClick={() => setSample({...sample,portrait:!sample.portrait,
          width:sample.portrait?sampleDisplay.width:360, height:sample.portrait?sampleDisplay.height:660})} icon={<Icon name="ArrowClockwise"/>}/>
      </>}
    </Flex>
    <ConfigProvider theme={{algorithm:display.light ? theme.defaultAlgorithm : graphiteAlgorithm}}>
      <div className="stage">
        <div className="phone-frame" style={{'--ratio':ratio,aspectRatio:ratio} as React.CSSProperties}>
          <div className="phone-content" data-light={display.light} data-sample={!phone}
            style={{fontSize:(100/display.width)+'cqw','--meter':phone ? display.accent : 'var(--ant-color-primary)'} as React.CSSProperties}>
            <Monitor layout={layout} display={display} hardware={preview.hardware}/>
            <div className="preview" style={layout.grid}>
              <Tiles deck={deck} columns={columns} connected={connected} song={song} artwork={display.artwork}/>
            </div>
          </div>
        </div>
      </div>
    </ConfigProvider>
  </>
}

// Hardware samples update independently of the tile controls and their menus.
const Tiles = memo(function Tiles({deck, columns, connected, song, artwork}: {
  deck: Deck; columns: number; connected: boolean; song: Song | null; artwork: boolean
}) {
  const hasSpace = deck.tiles.some(tile => !tile.hasContent)
  return deck.tiles.map(tile => <Dropdown key={tile.index} trigger={['contextMenu']} menu={{
      onClick: ({key}) => send(key, deck.pageId, tile.index),
      items: [
        {key:'select', label:t('deck.edit'), icon:<Icon name="Pencil"/>},
        {key:'runTile', label:t('deck.run'), icon:<Icon name="Play"/>, disabled:!tile.canRun || (tile.requiresDiscord && !connected)},
        {key:'duplicateTile', label:t('deck.duplicate'), icon:<Icon name="Copy"/>, disabled:!tile.hasContent || !hasSpace},
        {type:'divider'},
        {key:'deleteTile', label:t('app.delete'), icon:<Icon name="Trash2"/>, danger:true, disabled:!tile.hasContent}
      ]
    }}>
    <Button color={tile.selected ? 'primary' : 'default'} variant={tile.selected || tile.hasContent ? 'outlined' : 'dashed'}
      data-slot={tile.index} data-empty={!tile.hasContent} aria-pressed={tile.selected} className="tile"
      style={{backgroundColor: tile.background ?? undefined, color: tile.foreground ?? undefined, "--size":tile.iconSize / 100} as React.CSSProperties}
      aria-label={tile.name} title={tile.name + '\n' + t('editor.move')}
      onClick={() => send('select', undefined, tile.index)}
      onDoubleClick={() => deck.folderSlots.includes(tile.index) && send('open', deck.pageId, tile.index)}
      onPointerDown={e => tile.hasContent && beginDrag(e, tile.index)}
      onKeyDown={e => {
        if (!e.altKey) return
        const offsets: Record<string,number> = {ArrowUp:-columns, ArrowDown:columns, ArrowLeft:-1, ArrowRight:1}
        const delta = offsets[e.key]
        if (!delta) return
        e.preventDefault()
        const next = tile.index + delta
        if (['ArrowLeft','ArrowRight'].includes(e.key) && Math.floor((tile.index % deck.tilesPerScreen + delta)/columns) !== Math.floor((tile.index % deck.tilesPerScreen)/columns)) return
        if (deck.tiles.some(item => item.index === next)) {
          send('move', undefined, next, tile.index)
          const target = e.currentTarget.parentElement?.children[next % deck.tilesPerScreen] as HTMLButtonElement
          target?.focus()
        }
      }}>
      <div className="tile-content">
      {song && deck.songSlots.includes(tile.index) ? <>
        {artwork && song.cover && <img className="cover" alt="" src={'data:image/png;base64,' + song.cover}/>}
        <div className="song"><Icon name={deck.infoSlots.includes(tile.index) ? 'Spotify' : song.playing ? 'Pause' : 'Play'}/>
          <div><strong>{song.title}</strong><small>{song.artist}</small></div>
        </div>
      </> : <>
      {tile.image ? <img alt="" src={'data:image/png;base64,' + tile.image} /> :
        tile.hasContent ? <Icon name={tile.symbol} color={tile.iconColor}/> : <Icon name="Plus"/>}
      {deck.folderSlots.includes(tile.index) && <small className="folder-mark" title={t('nav.openFolder')}><Icon name="FolderOpen"/></small>}
      {tile.label && <span>{tile.label}</span>}
      </>}
      </div>
    </Button>
  </Dropdown>)
})
