import * as yup from 'yup';
export const CompanyIndustrySchema = yup.object().shape({
  name: yup.string().required('Name is required').max(255),
  applies_to: yup
    .string()
    .oneOf(['SUPPLIER', 'PROCUREMENT_ENTITY', 'BOTH'], 'Select a valid applicability')
    .required('Applicability is required'),
});
