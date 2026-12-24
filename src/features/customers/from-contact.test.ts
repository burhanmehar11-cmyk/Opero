import { customerFromContact } from './from-contact';

describe('customerFromContact', () => {
  it('takes only what the contact has, preferring a mobile number', () => {
    expect(
      customerFromContact({
        name: '  Sarah  Malik ',
        company: 'Malik Interiors',
        emails: [{ address: 'not-an-email' }, { label: 'work', address: 'sarah@malik.example' }],
        phones: [{ label: 'work', number: '+44 20 7946 0000' }, { label: 'mobile', number: '+44 7700 900123' }],
        addresses: [{ street: '12 High St', postcode: 'N1 9GU', city: 'London', country: 'United Kingdom' }],
      }),
    ).toEqual({
      name: 'Sarah Malik',
      company: 'Malik Interiors',
      email: 'sarah@malik.example',
      phone: '+44 7700 900123',
      address: '12 High St\nN1 9GU London\nUnited Kingdom',
    });
  });

  it('uses the company as the name for a company card and leaves the rest empty', () => {
    expect(customerFromContact({ name: null, company: 'Northwind', emails: [], phones: [{ number: '' }], addresses: [] })).toEqual({ name: 'Northwind' });
  });
});
