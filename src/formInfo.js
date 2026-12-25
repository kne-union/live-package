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
const FormInfo = Object.assign(FormInfoBase, {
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
