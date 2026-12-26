import { useState } from 'react'
import { Alert, Button, Card, Collapse, Dropdown, Flex, Input, Select, Space } from 'antd'
import { beginDrag } from './drag'
import { send, t, type Action, type Choice, type Deck, type Status, type Song, type PhonePreview } from './bridge'
import { Icon } from './Icon'
import { Inspector } from './Inspector'
import { Preview } from './Preview'
import { LayoutPicker } from './LayoutPicker'

function Collection({kind, items, selected, removable, folders = []}: {
  kind: 'Profile' | 'Page'; items: Choice[]; selected: string; removable: boolean; folders?: string[]
}) {
  const options = (folder: boolean) => items.filter(item => folders.includes(item.id) === folder)
    .map(item => ({value:item.id, label:item.name}))
  const field = kind.toLowerCase()
  const label = t(folders.includes(selected) ? 'action.nav.folder.name' : 'deck.' + field)
  const menu = t('deck.' + field + 's')
  return <Space.Compact className="collection">
    <Select<string> aria-label={label} title={label} value={selected} onChange={value => send(field,value)}
      prefix={<Icon name={kind === 'Profile' ? 'Person' : 'Collections'}/>}
      options={folders.length ? [
        {label:t('nav.pages'), options:options(false)},
        {label:t('nav.folders'), options:options(true)}
      ] : options(false)}/>
    {kind === 'Page' && <Button title={t('deck.newPage')} aria-label={t('deck.newPage')}
      onClick={() => send('createPage')} icon={<Icon name="Plus"/>}/>}
    <Dropdown trigger={['click']} menu={{
      onClick: ({key}) => send(key),
      items: [
        ...(kind === 'Profile' ? [{key:'createProfile', label:t('deck.create'), icon:<Icon name="Plus"/>}] : []),
        {key:'rename'+kind, label:t('deck.rename'), icon:<Icon name="Pencil"/>},
        ...(kind === 'Profile' ? [
          {type:'divider' as const},
          {key:'exportProfile', label:t('deck.exportProfile'), icon:<Icon name="Download"/>},
          {key:'exportProfiles', label:t('deck.exportProfiles'), icon:<Icon name="Collections"/>},
          {key:'importProfiles', label:t('deck.importProfiles'), icon:<Icon name="Upload"/>},
          {type:'divider' as const}
        ] : []),
        {key:'delete'+kind, label:t('deck.remove'), danger:true, disabled:!removable, icon:<Icon name="Trash2"/>}
      ]
    }}>
      <Button title={menu} aria-label={menu}>•••</Button>
    </Dropdown>
  </Space.Compact>
}

const categories: Record<string,string> = {
  navigation: 'FolderOpen', obs: 'ObsStudio', audio: 'Speaker2', spotify: 'Spotify', discord: 'Discord', system: 'Window'
}

function Library({actions, index}: {actions: Action[]; index: number}) {
  const [query, search] = useState('')
  const filter = query.trim().toLocaleLowerCase()
  const groups = new Map<string, Action[]>()
  for (const action of actions) {
    const category = action.category
    if (!(action.name + ' ' + t('categories.' + category)).toLocaleLowerCase().includes(filter)) continue
    if (!groups.has(category)) groups.set(category, [])
    groups.get(category)!.push(action)
  }
  const [expanded, setExpanded] = useState<string[]>(['navigation'])
  return <Card className="actions" size="small" title={t('deck.actions')} classNames={{body:'action-content'}}>
    <Input prefix={<Icon name="Search"/>} id="action-search" allowClear value={query} onChange={e => search(e.target.value)}
      placeholder={t('deck.search')} aria-label={t('deck.search')}/>
    <div className="library scroll">
      {!groups.size && <p>{t('deck.noActions')}</p>}
      <Collapse ghost expandIconPlacement="end" activeKey={filter ? [...groups.keys()] : expanded}
        onChange={keys => { if (!filter) setExpanded(keys) }}
        items={[...groups].map(([category, items]) => ({
          key:category,
          label:<Flex align="center" gap={10}><Icon name={categories[category]}/>{t('categories.'+category)}</Flex>,
          children:items.map(action => <Button type="text" block key={action.id} title={t('deck.assignHint')}
            onPointerDown={e => beginDrag(e, action.id)}
            onClick={() => send('assign', action.id, index)} icon={<Icon name={action.icon}/>}>
            {action.name}
          </Button>)
        }))}/>
    </div>
  </Card>
}

export function Workspace({deck: d, actions, icons, status, song, preview}: {preview: PhonePreview; song: Song | null; status: Status; deck: Deck; actions: Action[]; icons: Choice[]}) {
  const parent = d.pages.find(p => p.id === d.parentId)
  const busy = status.discordBusy
  const connected = !!status.discord.account
  return <main className="workspace">
    <div className="canvas scroll">
      <Flex className="toolbar" gap={10} align="center" wrap>
        <Collection kind="Profile" items={d.profiles} selected={d.profileId} removable={d.profiles.length > 1}/>
        <Collection folders={d.folderIds} kind="Page" items={d.pages} selected={d.pageId} removable={d.canDeletePage}/>
        <LayoutPicker key={d.pageId} deck={d}/>
      </Flex>
      {d.folderIds.includes(d.pageId) && parent && <Flex align="center" gap={8} className="path">
        <Button type="text" title={t('nav.back')} onClick={() => send('page', parent.id)} icon={<Icon name="ArrowLeft"/>}>
          {parent.name}
        </Button>
        <Icon name="FolderOpen"/>{d.pages.find(p => p.id === d.pageId)?.name}
      </Flex>}
      {d.needsDiscord && !connected && <Alert showIcon icon={<Icon name="Discord"/>}
        title={busy ? t('discord.wait') : t('discord.required')}
        description={!busy && status.discord.message}
        action={<Button type={busy ? 'default' : 'primary'} onClick={() => send(busy ? 'discordCancel' : 'discordConnect')}>
          {t(busy ? 'app.cancel' : 'discord.connect')}
        </Button>}/>}
      <Preview connected={connected} song={song} preview={preview} deck={d}/>
      {d.screens.length > 1 && <Flex align="center" justify="center" gap={8} className="screens">
        {t('deck.screen')}
        <Select value={d.selectedScreen} aria-label={t('deck.screen')} onChange={value => send('screen',value)}
          options={d.screens.map(n => ({value:n-1,label:n}))}/>
      </Flex>}
    </div>
    <Card size="small" className="scroll inspector-frame"><Inspector connected={connected} open={() => send('open', d.pageId, d.index)} d={d} icons={icons}/></Card>
    <Library actions={actions} index={d.index}/>
  </main>
}
