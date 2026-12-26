import { useEffect } from 'react'
import { Badge, Button, Flex, Select, Typography } from 'antd'
import { send, t, type Pair } from './bridge'
import { Icon } from './Icon'
import './settings.css'

const { Text, Title } = Typography
const stamp = new Intl.DateTimeFormat(undefined, {dateStyle:'medium', timeStyle:'short'})
const clock = new Intl.DateTimeFormat(undefined, {timeStyle:'medium'})

function Pairing({pair}: {pair: Pair}) {
  return <section className="pairing">
    {pair.qr && <img alt={t('devices.showQr')} src={'data:image/png;base64,' + pair.qr}/>}
    <Flex vertical gap={12}>
      <Title level={5}>{t('devices.pairAndroid')}</Title>
      <Text type="secondary">{t('devices.instructions')}</Text>
      {pair.addresses.length > 1 && <Flex vertical gap={4}>
        <label htmlFor="network">{t('devices.networkAddress')}</label>
        <Select id="network" value={pair.address} onChange={address => send('address', address)}
          options={pair.addresses.map(address => ({value:address, label:address}))}/>
      </Flex>}
      <Flex gap={16} align="center" wrap>
        <Button onClick={() => send('copy')} icon={<Icon name="Link"/>}>{t('devices.copy')}</Button>
        <Flex gap={6} align="center"><Icon name="Clock"/>{pair.expiry}</Flex>
      </Flex>
    </Flex>
  </section>
}

export function Devices({pair}: {pair: Pair}) {
  useEffect(() => {
    const timer = setInterval(() => send('tick'), 1000)
    return () => clearInterval(timer)
  }, [])
  const online = pair.devices.filter(device => device.connected).length
  return <main className="scroll management">
    <div className="management-content">
      <Flex justify="space-between" align="center">
        <Title level={4}>{t('devices.title')}</Title>
        {pair.hasLink
          ? <Button onClick={() => send('stopOffer')}>{t('devices.stop')}</Button>
          : <Button type="primary" icon={<Icon name="QrCode"/>} onClick={() => send('offer')}>{t('devices.add')}</Button>}
      </Flex>
      {pair.hasLink ? <Pairing pair={pair}/> :
        <Text type="secondary">{t(pair.devices.length ? 'devices.knownHint' : 'devices.closed')}</Text>}
      {pair.message && <Text role="status">{pair.message}</Text>}
      <section>
        <Flex className="device-heading" justify="space-between" align="center">
          <Title level={5}>{t('devices.list')} ({pair.devices.length})</Title>
          <Text type="secondary">{t('devices.count').replace('{0}', String(online))}</Text>
        </Flex>
        {!pair.devices.length && <Text type="secondary">{t('devices.empty')}</Text>}
        {pair.devices.map(device => <Flex className="setting-row" align="center" gap={16} key={device.id}>
          <Icon name="Smartphone"/>
          <Flex vertical flex={1} className="device-info">
            <Text strong>{device.name}</Text>
            <Text type="secondary">{device.connected ? t('devices.since').replace('{0}',stamp.format(device.connected))
              : t('devices.added').replace('{0}',stamp.format(device.added))}</Text>
            {device.lastPress != null && <Text type="secondary">{t('devices.lastPress').replace('{0}',clock.format(device.lastPress))}</Text>}
          </Flex>
          <Badge status={device.connected ? 'success' : 'default'} text={t(device.connected ? 'devices.online' : 'devices.offline')}/>
          <Button danger type="text" onClick={() => send('revoke', device.id)}>{t('devices.revoke')}</Button>
        </Flex>)}
      </section>
    </div>
  </main>
}
