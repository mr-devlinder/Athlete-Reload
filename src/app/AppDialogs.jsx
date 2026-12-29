import { AthleteProfileModal } from '../components/account/AthleteProfileModal'
import { CheckoutModal } from '../components/check-in/CheckoutModal'
import { CheckoutSavedModal, EventPlanModal } from '../components/check-in/EventPlanModal'
import { DialogShell } from '../components/ui/DialogShell'
import { Dialog } from '../components/ui/overlays/OverlayPrimitives'
import { LegalModal } from './legal/LegalModal'

export function AppDialogs({ app }) {
  return (
    <>
      {app.checkoutEvent && <CheckoutDialog app={app} event={app.checkoutEvent} />}
      {app.isAthleteProfileOpen && <AthleteProfileModal onClose={() => app.setIsAthleteProfileOpen(false)} onSave={app.updateAthleteProfile} profile={app.athleteProfile} />}
      {app.submittedRecommendation && <SavedDialog app={app} />}
      {app.guidanceNotice && <NoticeDialog action="Continue" message={app.guidanceNotice} onClose={() => app.setGuidanceNotice('')} title="Your data is saved." />}
      {app.persistenceNotice && <NoticeDialog action="Go back" message={app.persistenceNotice} onClose={() => app.setPersistenceNotice('')} title="We couldn’t save that." />}
      {app.isSignOutConfirmOpen && <SignOutDialog onCancel={() => app.setIsSignOutConfirmOpen(false)} onConfirm={() => { app.setIsSignOutConfirmOpen(false); app.signOut() }} />}
      {app.activeLegalModal && <LegalModal onClose={() => app.setActiveLegalModal(null)} type={app.activeLegalModal} />}
    </>
  )
}

function CheckoutDialog({ app, event }) {
  const preCheckIn = app.history.find((entry) => entry.eventId === event.id)
  return (
    <CheckoutModal
      athleteProfile={app.athleteProfile}
      checkout={app.checkouts.find((checkout) => checkout.id === event.checkoutId || checkout.eventId === event.id)}
      event={event}
      preCheckIn={preCheckIn}
      preCheckInPainReports={app.painReports.filter((report) => report.sourceType === 'check_in' && report.sourceId === preCheckIn?.id)}
      onClose={() => app.setCheckoutEvent(null)}
      onOpenRecovery={() => { app.setCheckoutEvent(null); app.setActiveView('Body') }}
      onSave={app.saveCheckout}
    />
  )
}

function SavedDialog({ app }) {
  const context = app.submittedRecommendationContext
  const close = () => app.setSubmittedRecommendation(null)
  if (context.scoreLabel === 'recovery') return <CheckoutSavedModal context={context} onClose={close} onOpenRecovery={() => { close(); app.setActiveView('Body') }} />
  return <EventPlanModal checkIn={context.checkIn} context={context} onClose={close} recommendation={app.submittedRecommendation} />
}

function NoticeDialog({ action, message, onClose, title }) {
  return (
    <Dialog className="recommendation-error-overlay" onClose={onClose} open title={title}>
      <section className="recommendation-modal">
        <p>{message}</p>
        <button className="primary-button" onClick={onClose} type="button">{action}</button>
      </section>
    </Dialog>
  )
}

function SignOutDialog({ onCancel, onConfirm }) {
  return (
    <DialogShell backdropClassName="sign-out-confirmation-backdrop" className="sign-out-confirmation" onClose={onCancel} showClose={false} title="Sign out?">
      <p>Your data stays saved. Sign in again to see it.</p>
      <div className="sign-out-confirmation-actions">
        <button className="secondary-button" onClick={onCancel} type="button">Cancel</button>
        <button className="primary-button" onClick={onConfirm} type="button">Sign out</button>
      </div>
    </DialogShell>
  )
}
