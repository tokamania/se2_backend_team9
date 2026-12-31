/**
 * Hardcoded mock user accounts for UniRide AUTH.
 * Includes verified drivers and passengers cross-referenced by rides, requests, and ratings.
 * @module models/data/users
 */

/** @type {Array<Object>} */
export const users = [
  // User 1: verified ECE driver & passenger (owner of rides 101 and 103)
  {
    userId: 1,
    firstName: 'Georgios',
    lastName: 'Papadopoulos',
    email: 'gpapadop@ece.auth.gr',
    phone: '+306971112233',
    gender: 'MALE',
    averageRating: 4.8,
    isVerified: true,
    profilePicture: 'https://api.uniride.auth.gr/avatars/user1.png',
    roles: ['driver', 'passenger']
  },
  // User 2: verified CSD driver & passenger (owner of women-only ride 102)
  {
    userId: 2,
    firstName: 'Maria',
    lastName: 'Papadaki',
    email: 'mpapadaki@csd.auth.gr',
    phone: '+306982223344',
    gender: 'FEMALE',
    averageRating: 4.9,
    isVerified: true,
    profilePicture: 'https://api.uniride.auth.gr/avatars/user2.png',
    roles: ['driver', 'passenger']
  },
  // User 3: verified Math passenger (booked on rides 101 and 103)
  {
    userId: 3,
    firstName: 'Nikos',
    lastName: 'Karagiannis',
    email: 'nkarag@math.auth.gr',
    phone: '+306943334455',
    gender: 'MALE',
    averageRating: 4.6,
    isVerified: true,
    profilePicture: 'https://api.uniride.auth.gr/avatars/user3.png',
    roles: ['passenger']
  },
  // User 4: verified Med passenger (pending request on women-only ride 102)
  {
    userId: 4,
    firstName: 'Elena',
    lastName: 'Dimitriou',
    email: 'edimitri@med.auth.gr',
    phone: '+306934445566',
    gender: 'FEMALE',
    averageRating: 5.0,
    isVerified: true,
    profilePicture: 'https://api.uniride.auth.gr/avatars/user4.png',
    roles: ['passenger']
  }
];