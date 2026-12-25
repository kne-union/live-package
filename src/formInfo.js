import FormInfoBase, { Form, List, FormModal, fields } from '@kne/form-info';
import useFormModal from './useFormModal';

/** 把 @kne/form-info 的具名导出补齐到默认导出上，兼容 components-core:FormInfo 的访问方式 */
const FormInfo = Object.assign(FormInfoBase, {
  Form,
  List,
  FormModal,
  fields,
  useFormModal
});

export { Form, List, FormModal, fields, useFormModal };
export default FormInfo;
