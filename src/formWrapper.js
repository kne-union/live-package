const FORM_INFO_SCOPE_TOKEN = 'components-core:FormInfo';

/** FormInfo 字段/列表依赖 Form 上下文，独立渲染时需外包 FormInfo.Form */
export const ensureFormInfoFormWrapper = (jsxContent, scope = {}) => {
  const text = (jsxContent || '').trim();

  if (!text) {
    return { content: text, lineOffset: 0 };
  }

  const usesFormInfo = Object.values(scope).includes(FORM_INFO_SCOPE_TOKEN) || /<FormInfo[\s.>/]/.test(text);

  if (!usesFormInfo || /<FormInfo\.Form[\s>]/.test(text)) {
    return { content: text, lineOffset: 0 };
  }

  return {
    content: `<FormInfo.Form data={{}}>\n${text}\n</FormInfo.Form>`,
    lineOffset: 1
  };
};
