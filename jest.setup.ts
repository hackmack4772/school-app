// Test environment: fixed config values and the official mocks for native storage and connectivity.
process.env.EXPO_PUBLIC_API_URL = 'http://localhost:3000'
process.env.EXPO_PUBLIC_OIDC_ISSUER = 'http://localhost:8080/realms/school'
process.env.EXPO_PUBLIC_OIDC_CLIENT_ID = 'school-app'

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
)
jest.mock('@react-native-community/netinfo', () => require('@react-native-community/netinfo/jest/netinfo-mock.js'))
