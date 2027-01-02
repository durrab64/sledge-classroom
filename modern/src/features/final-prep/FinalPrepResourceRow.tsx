// One explicitly configured Final Prep resource, rendered as a safe external
// link. Unsafe or malformed URLs yield null so a broken or dead card is never
// emitted.

import { getResourceIconInfo } from '@/features/courses/resourceHelpers';
import { inferResourceType } from '@/lib/resourceUrl';
import {
  getFinalPrepResourceLink,
  type FinalPrepResource,
} from './finalPrepData';

export interface FinalPrepResourceRowProps {
  resource: FinalPrepResource;
}

export function FinalPrepResourceRow({
  resource,
}: FinalPrepResourceRowProps) {
  const link = getFinalPrepResourceLink(resource);
  if (!link) return null;

  const fileType =
    resource.fileType ?? (inferResourceType(resource.url) || undefined);
  const iconInfo = getResourceIconInfo(fileType ?? 'link');
  const typeLabel = fileType && fileType !== 'link' ? iconInfo.label : 'Link';

  return (
    <li className="fp-resource-item">
      <a
        className="fp-resource"
        href={link.href}
        target="_blank"
        rel="noopener noreferrer"
        data-resource-id={resource.id}
        data-file-type={fileType ?? 'link'}
      >
        <span className="fp-resource-icon" aria-hidden="true">
          <i className={iconInfo.icon} />
        </span>
        <span className="fp-resource-body">
          <span className="fp-resource-title">{resource.title}</span>
          {resource.description ? (
            <span className="fp-resource-desc">{resource.description}</span>
          ) : null}
          <span className="fp-resource-meta">
            <span className="fp-resource-badge">{typeLabel}</span>
            <span className="fp-resource-source">{link.source}</span>
          </span>
        </span>
        <span className="fp-resource-action">
          <span className="fp-resource-open">
            {link.externalLabel}
            <i
              className="fas fa-arrow-up-right-from-square"
              aria-hidden="true"
            />
          </span>
          <span className="fp-resource-external">Opens in new tab</span>
        </span>
      </a>
    </li>
  );
}
