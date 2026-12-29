import { Dialog } from '../../components/ui/overlays/OverlayPrimitives'
import { legalContentV2 } from './legalContent'

export function LegalModal({ onClose, type }) {
  const content = legalContentV2[type]

  return (
    <Dialog className="legal-overlay" eyebrow="Athlete Reload" onClose={onClose} open title={content.title}>
      <section className="disclaimer-modal">
        <div className="disclaimer-content">
          {content.sections.map((section) => (
            <section key={section.title}>
              <h3>{section.title}</h3>
              {section.body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </section>
          ))}
          <p><strong>Last Updated:</strong> December 29, 2026</p>
        </div>
      </section>
    </Dialog>
  )
}
