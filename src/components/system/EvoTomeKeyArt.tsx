import React, { useState } from 'react';
import { domainCssVariables, domainForTome } from '../../design-system/evoDomains';
import { getTomeKeyArt } from '../../data/tomoKeyArt';

export const EvoTomeKeyArt: React.FC<{
  tomeNumber: string | number;
  title?: string;
  subtitle?: string;
  className?: string;
  showTitle?: boolean;
  eager?: boolean;
  children?: React.ReactNode;
}> = ({ tomeNumber, title, subtitle, className = '', showTitle = true, eager = false, children }) => {
  const number = String(tomeNumber).replace(/\D/g, '').padStart(2, '0');
  const theme = domainForTome(number);
  const [failed, setFailed] = useState(false);
  return (
    <figure className={`evo-tome-key-art ${className}`} data-tome={number} style={domainCssVariables(theme)}>
      {!failed ? <img src={getTomeKeyArt(number)} alt={title ? `Arte conceptual del Tomo ${number}: ${title}` : `Arte conceptual del Tomo ${number}: ${theme.label}`} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} onError={() => setFailed(true)} /> : <div className="evo-tome-key-art__fallback" aria-hidden="true"><span>{number}</span></div>}
      <div className="evo-tome-key-art__shade" aria-hidden="true" />
      <div className="evo-tome-key-art__top"><span><i aria-hidden="true" />EVO LABS</span><strong>T.{number}</strong></div>
      <span className="evo-tome-key-art__watermark" aria-hidden="true">{number}</span>
      {showTitle && title && <figcaption className="evo-tome-key-art__caption"><span>{theme.label}</span><strong>{title}</strong>{subtitle && <small>{subtitle}</small>}</figcaption>}
      {children}
    </figure>
  );
};
