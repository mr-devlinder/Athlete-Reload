import { DATA_SOURCE_STATUS, getVisibleProviderCapabilities } from '../../domain/integrations/providerCapabilities'

export function IntegrationHub({ connections = [], onManage }) {
  const providers = getVisibleProviderCapabilities()

  if (providers.length === 0) {
    return (
      <div className="integration-empty" role="status">
        <strong>No supported data sources are available yet.</strong>
        <p>Your readiness still works from check-ins, event history, recovery, and nutrition records. New sources appear here only after their security and reliability checks pass.</p>
      </div>
    )
  }

  return (
    <div className="integration-list">
      {providers.map((provider) => {
        const connection = connections.find((item) => item.provider === provider.id)
        const status = connection?.connection_status ?? 'available'
        const canPause = ['connected', 'paused'].includes(status)
        const requiresRepair = ['permission_expired', 'sync_problem'].includes(status)

        return (
          <article className="integration-card" key={provider.id}>
            <div>
              <div className="integration-heading">
                <h3>{provider.label}</h3>
                <span className={`integration-status status-${status}`}>{DATA_SOURCE_STATUS[status] ?? 'Available'}</span>
              </div>
              <p>{provider.capabilities.join(' · ')}</p>
              {connection?.last_synced_at && <small>Last synced {new Date(connection.last_synced_at).toLocaleString()}</small>}
            </div>
            <div className="integration-actions">
              {!connection && <button className="primary-button compact-action" onClick={() => onManage?.(provider.id, 'connect')} type="button">Connect</button>}
              {canPause && (
                <button className="secondary-button compact-action" onClick={() => onManage?.(provider.id, status === 'paused' ? 'resume' : 'pause')} type="button">
                  {status === 'paused' ? 'Resume use' : 'Pause use'}
                </button>
              )}
              {connection && <button className="secondary-button compact-action" onClick={() => onManage?.(provider.id, requiresRepair ? 'reconnect' : 'resync')} type="button">{requiresRepair ? 'Reconnect' : 'Resync'}</button>}
              {connection && <button className="remove-button compact-action" onClick={() => onManage?.(provider.id, 'revoke')} type="button">Disconnect and delete data</button>}
            </div>
          </article>
        )
      })}
    </div>
  )
}
