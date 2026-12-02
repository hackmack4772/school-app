// Optional haptic feedback; silently does nothing where unsupported (web, some devices).
import { Platform } from 'react-native'
import * as Haptics from 'expo-haptics'

export function hapticSuccess() {
  if (Platform.OS === 'web') return
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
}
