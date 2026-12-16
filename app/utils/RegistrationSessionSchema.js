import * as yup from 'yup';

export const RegistrationSessionSchema = yup.object({
  year: yup.number().integer().min(new Date().getFullYear(), 'Use the current year or a future year.').required('Registration year is required.'),
  opens_at: yup.string().required('Opening date is required.'),
  closes_at: yup.string().required('Closing date is required.').test('after-opening', 'Closing date must be on or after the opening date.', function (value) {
    return !value || !this.parent.opens_at || value >= this.parent.opens_at;
  }),
  status: yup.string().oneOf(['ACTIVE', 'INACTIVE']).required(),
});
