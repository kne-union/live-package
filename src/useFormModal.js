import React, { useCallback, useState } from 'react';
import { FormModal } from '@kne/form-info';

/**
 * 声明式表单弹窗 Hook，与 form-creator 一样复用 @kne/form-info 的 FormModal。
 * 返回可调用的开窗函数，附带 modal 元素供调用方直接渲染进 JSX，不依赖远程组件或 ContextHolder。
 *
 * @example
 * const formModal = useFormModal({ renderModal });
 * formModal({ title, formProps: { data, onSubmit }, children });
 * return <>{content}{formModal.modal}</>;
 */
const useFormModal = (defaultOptions = {}) => {
  const [config, setConfig] = useState(null);
  const close = useCallback(() => setConfig(null), []);
  const open = useCallback(
    props => setConfig({ ...defaultOptions, ...props, key: Date.now() }),
    // defaultOptions 仅作默认值来源，调用时 props 优先
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [defaultOptions.renderModal, defaultOptions.width, defaultOptions.className]
  );
  const modal = config ? (
    <FormModal
      key={config.key}
      {...config}
      open
      onCancel={(...args) => {
        config.onCancel?.(...args);
        close();
      }}
      formProps={{
        ...config.formProps,
        onSubmit: async (...args) => {
          const res = await config.formProps?.onSubmit?.(...args);
          if (res !== false) {
            close();
          }
          return res;
        }
      }}
    />
  ) : null;
  return Object.assign(open, { close, modal });
};

export default useFormModal;
