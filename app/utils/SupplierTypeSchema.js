import * as yup from 'yup';

export const SupplierTypeSchema = yup.object().shape({
  name: yup.string().trim().required('Supplier type name is required').max(255),
});
