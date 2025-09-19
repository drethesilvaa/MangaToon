import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  ThemeProvider,
} from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import "react-native-reanimated";

import { useColorScheme } from "@/hooks/use-color-scheme";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import SearchScreen from "./(tabs)";
import MangaScreen from "./(tabs)/manga/[title]";
import ReaderScreen from "./reader/[chapterId]";
import TabLayout from "./(tabs)/_layout";

export const unstable_settings = {
  anchor: "(tabs)",
};

export type RootStackParamList = {
  Search: undefined;
  Manga: { anilistId: number; title: string; mangadexId?: string };
  Reader: { chapterId: string; title: string };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={DefaultTheme}>
      <Stack.Navigator>
        <Stack.Screen name="Search" component={SearchScreen} />
        <Stack.Screen name="Manga" component={MangaScreen} />
        <Stack.Screen name="Reader" component={ReaderScreen} />
      </Stack.Navigator>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
