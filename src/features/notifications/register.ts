// Push stub: ask permission and get the Expo push token. Sending it to the backend is a TODO.
import { Platform } from 'react-native'
import Constants from 'expo-constants'

export async function registerForPush(): Promise<string | null> {
  if (Platform.OS === 'web') return null
  try {
    const { AndroidImportance, getExpoPushTokenAsync, requestPermissionsAsync, setNotificationChannelAsync } =
      await import('expo-notifications')
    if (Platform.OS === 'android') {
      await setNotificationChannelAsync('default', { name: 'default', importance: AndroidImportance.DEFAULT })
    }
    const { status } = await requestPermissionsAsync()
    if (status !== 'granted') return null
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined
    if (!projectId) return null // set by `eas init`; until then there is no push token
    const { data } = await getExpoPushTokenAsync({ projectId })
    // TODO(backend): POST the token to the devices endpoint when it exists
    return data
  } catch {
    return null // Expo Go and simulators cannot receive remote pushes; never block the app on this
  }
}
