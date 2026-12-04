// Adapted from React Native Reusables' MIT-licensed NativeWind Card.
// https://reactnativereusables.com/r/nativewind/card.json
import { View, type ViewProps } from 'react-native'

export function CardSurface(props: ViewProps) {
  return <View className="flex flex-col gap-2 rounded-2xl border p-4" {...props} />
}
