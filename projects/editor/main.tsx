import './scrollbars'
import { useMemo, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { Alert, App, Badge, Button, ConfigProvider, Layout, Flex, Typography, Segmented, theme, type ThemeConfig } from 'antd'
import { Devices } from './Devices'
import { send, t, useEditor } from './bridge'
import { Workspace } from './Deck'
import { Settings, Updates } from './Settings'
import { Icon } from './Icon'
import { graphiteAlgorithm } from './theme'
import './style.css'
import './graphite.css'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
function subscribe(listener: () => void) {
  reduced.addEventListener('change', listener)
  return () => reduced.removeEventListener('change', listener)
}

function Editor() {
  const {song, preview, status, deck, prefs, pair, actions, icons, defaultAccent, error} = useEditor()
  const systemReduced = useSyncExternalStore(subscribe, () => reduced.matches)
  const {light, accent, ink, reduceMotion} = status ?? {}
  const motion = !systemReduced && !reduceMotion
  const design = useMemo<ThemeConfig>(() => ({
    algorithm: light ? theme.defaultAlgorithm : graphiteAlgorithm,
    token: {
      motion,
      ...(!light && {colorPrimary: defaultAccent, borderRadius: 8}),
      ...(accent && {colorPrimary: accent})
    },
    components: {
      Button: {primaryColor: accent ? ink : light ? '#fff' : '#202124'},
      ...(!light && {Segmented: {trackBg: '#222326', itemSelectedBg: '#4b4d52'}})
    }
  }), [light, accent, ink, motion, defaultAccent])
  if (!status) return null
  const count = status.connectedCount
  const connection = !status.serverReady ? status.serverStatus
    : count === 0 ? t('devices.noneConnected')
    : count === 1 ? t('devices.oneConnected')
    : t('devices.manyConnected').replace('{0}', String(count))
  return <ConfigProvider theme={design}>
    <App><Layout className={light ? 'app' : 'app graphite'}
      data-reduced={!motion} data-scrollbars={status.alwaysShowScrollbars}
      style={{colorScheme: light ? 'light' : 'dark'}}>
      <nav className="topbar">
        <Flex align="center" gap="small" className="brand"><Icon name="Grid"/><Typography.Text strong>{t('app.name')}</Typography.Text></Flex>
        <Segmented value={pair ? 'devices' : prefs ? 'settings' : 'deck'} onChange={tab => send('tab',tab)}
          options={[
            {value:'deck', icon:<Icon name="Monitor"/>, label:t('nav.deck')},
            {value:'devices', icon:<Icon name="QrCode"/>, label:t('devices.title'), disabled:!status.serverReady},
            {value:'settings', icon:<Icon name="Settings"/>, label:t('app.settings')}
          ]}/>
        {!count && status.serverReady && deck ?
          <Button type="primary" title={connection} onClick={() => send('tab','devices')}
            icon={<Icon name="Plus"/>}>{t('devices.connectPhone')}</Button> :
          <span role="status" title={connection}><Badge status={count ? 'success' : 'default'} text={connection}/></span>}
      </nav>
      {error && <Alert banner type="error" title={error}/>}
      {deck && status.hasUpdate && <div className="notice"><Updates status={status}/></div>}
      {deck && preview && <Workspace preview={preview} song={song} key={deck.profileId} status={status} deck={deck} actions={actions} icons={icons}/>}
      {pair && <Devices pair={pair}/>}
      {prefs && <Settings prefs={prefs} status={status} defaultAccent={defaultAccent}/>}
    </Layout></App>
  </ConfigProvider>
}

createRoot(document.getElementById('root')!).render(<Editor/>)
send('ready')
