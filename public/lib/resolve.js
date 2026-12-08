// Which template draws a project: a library template, or a custom formula.
import { TEMPLATES, TEMPLATE_BY_ID } from './templates.js';
import { customTemplate } from './custom.js';

/** Formula A: the project's custom formula when it has one, else its library template. */
export const templateOf = project => (project.custom ? customTemplate(project.custom) : TEMPLATE_BY_ID.get(project.templateId) ?? TEMPLATES[0]);
/** Formula B of a blend, or null. */
export const blendTemplateOf = project => {
  const blend = project.blend;
  if (!blend) return null;
  return blend.custom ? customTemplate(blend.custom) : TEMPLATE_BY_ID.get(blend.templateId) ?? null;
};
