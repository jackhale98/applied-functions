/** Plain-text notation used in titles, summaries and headings, rendered as HTML: J_ν, H_{ν+1}, σ_θ, e^{−βx}, L^3.
    Takes text that is already HTML-escaped. */
export const scripts = (html: string) => html
  .replace(/\^\{([^}]*)\}/g, '<sup>$1</sup>')
  .replace(/([A-Za-zα-ωΑ-Ω)])\^([−-]?[A-Za-z0-9α-ω]+)/g, '$1<sup>$2</sup>')
  .replace(/([A-Za-zα-ωΑ-Ω])_\{([^}]*)\}/g, '$1<sub>$2</sub>')
  .replace(/([A-Za-zα-ωΑ-Ω])_([A-Za-z0-9α-ω,]+)/g, '$1<sub>$2</sub>');
