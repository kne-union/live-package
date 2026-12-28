import React, { useState } from 'react';
import { App, Modal as AntdModal } from 'antd';
import useRefCallback from '@kne/use-ref-callback';

/** 普通弹窗：传入 renderModal 时交给宿主渲染，否则使用 antd Modal */
export const LiveModal = ({ renderModal, ...props }) => {
  if (typeof renderModal === 'function') {
    return renderModal(props);
  }
  return <AntdModal {...props} />;
};

/** 确认弹窗：传入 renderModal 时以声明式弹窗交给宿主渲染，否则使用 antd App.modal.confirm */
export const useLiveConfirm = renderModal => {
  const { modal } = App.useApp();
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(false);
  const custom = typeof renderModal === 'function';

  const confirm = useRefCallback(options => {
    if (!custom) {
      modal.confirm(options);
      return;
    }
    setLoading(false);
    setConfig(options);
  });

  const close = () => setConfig(null);

  const handleOk = async () => {
    setLoading(true);
    try {
      await config.onOk?.();
      close();
    } finally {
      setLoading(false);
    }
  };

  const holder =
    custom && config
      ? renderModal({
          open: true,
          title: config.title,
          children: config.content,
          okButtonProps: config.okButtonProps,
          confirmLoading: loading,
          onOk: handleOk,
          onCancel: close
        })
      : null;

  return { confirm, holder };
};
