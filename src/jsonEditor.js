import React from 'react';
import CodeEditor from '@kne/react-code-editor';

/** 基于 @kne/react-code-editor 的 JSON 字段编辑器，保持原 @components/JSONEditor.Field 调用形式 */
const JSONEditor = {
  Field: ({ value, onChange, height = 160, readOnly = false, ...rest }) => (
    <CodeEditor
      height={height}
      defaultLanguage="json"
      value={typeof value === 'string' ? value : value == null ? '' : JSON.stringify(value, null, 2)}
      options={{ readOnly, minimap: { enabled: false }, lineNumbers: 'off' }}
      onChange={next => onChange?.(next)}
      {...rest}
    />
  )
};

export default JSONEditor;
