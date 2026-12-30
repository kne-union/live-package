import FormInfoBase, {
  Form,
  List,
  TableList,
  MultiField,
  FormModal,
  FormSteps,
  FormStepsModal,
  fields,
  SubmitButton,
  CancelButton,
  ResetButton
} from '@kne/form-info';
import useFormModal from './useFormModal';

/** 把 @kne/form-info 的具名导出补齐到默认导出上，兼容 components-core:FormInfo 的访问方式 */
const FormInfo = FormInfoBase;
const formInfoExtras = {
  Form,
  List,
  TableList,
  MultiField,
  FormModal,
  FormSteps,
  FormStepsModal,
  fields,
  SubmitButton,
  CancelButton,
  ResetButton,
  useFormModal
};
// 默认导出是带只读 getter 的组件函数，不能整体 Object.assign（会抛 TypeError）
Object.keys(formInfoExtras).forEach(key => {
  if (!(key in FormInfo)) {
    Object.defineProperty(FormInfo, key, {
      configurable: true,
      enumerable: true,
      value: formInfoExtras[key]
    });
  }
});

export {
  Form,
  List,
  TableList,
  MultiField,
  FormModal,
  FormSteps,
  FormStepsModal,
  fields,
  SubmitButton,
  CancelButton,
  ResetButton,
  useFormModal
};
export default FormInfo;
