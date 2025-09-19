// import { Image } from 'expo-image';
// import { Platform, StyleSheet } from 'react-native';

// import { HelloWave } from '@/components/hello-wave';
// import ParallaxScrollView from '@/components/parallax-scroll-view';
// import { ThemedText } from '@/components/themed-text';
// import { ThemedView } from '@/components/themed-view';
// import { Link } from 'expo-router';

// export default function HomeScreen() {
//   return (
//     <ParallaxScrollView
//       headerBackgroundColor={{ light: '#A1CEDC', dark: '#1D3D47' }}
//       headerImage={
//         <Image
//           source={require('@/assets/images/partial-react-logo.png')}
//           style={styles.reactLogo}
//         />
//       }>
//       <ThemedView style={styles.titleContainer}>
//         <ThemedText type="title">Welcome!</ThemedText>
//         <HelloWave />
//       </ThemedView>
//       <ThemedView style={styles.stepContainer}>
//         <ThemedText type="subtitle">Step 1: Try it</ThemedText>
//         <ThemedText>
//           Edit <ThemedText type="defaultSemiBold">app/(tabs)/index.tsx</ThemedText> to see changes.
//           Press{' '}
//           <ThemedText type="defaultSemiBold">
//             {Platform.select({
//               ios: 'cmd + d',
//               android: 'cmd + m',
//               web: 'F12',
//             })}
//           </ThemedText>{' '}
//           to open developer tools.
//         </ThemedText>
//       </ThemedView>
//       <ThemedView style={styles.stepContainer}>
//         <Link href="/modal">
//           <Link.Trigger>
//             <ThemedText type="subtitle">Step 2: Explore</ThemedText>
//           </Link.Trigger>
//           <Link.Preview />
//           <Link.Menu>
//             <Link.MenuAction title="Action" icon="cube" onPress={() => alert('Action pressed')} />
//             <Link.MenuAction
//               title="Share"
//               icon="square.and.arrow.up"
//               onPress={() => alert('Share pressed')}
//             />
//             <Link.Menu title="More" icon="ellipsis">
//               <Link.MenuAction
//                 title="Delete"
//                 icon="trash"
//                 destructive
//                 onPress={() => alert('Delete pressed')}
//               />
//             </Link.Menu>
//           </Link.Menu>
//         </Link>

//         <ThemedText>
//           {`Tap the Explore tab to learn more about what's included in this starter app.`}
//         </ThemedText>
//       </ThemedView>
//       <ThemedView style={styles.stepContainer}>
//         <ThemedText type="subtitle">Step 3: Get a fresh start</ThemedText>
//         <ThemedText>
//           {`When you're ready, run `}
//           <ThemedText type="defaultSemiBold">npm run reset-project</ThemedText> to get a fresh{' '}
//           <ThemedText type="defaultSemiBold">app</ThemedText> directory. This will move the current{' '}
//           <ThemedText type="defaultSemiBold">app</ThemedText> to{' '}
//           <ThemedText type="defaultSemiBold">app-example</ThemedText>.
//         </ThemedText>
//       </ThemedView>
//     </ParallaxScrollView>
//   );
// }

// const styles = StyleSheet.create({
//   titleContainer: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     gap: 8,
//   },
//   stepContainer: {
//     gap: 8,
//     marginBottom: 8,
//   },
//   reactLogo: {
//     height: 178,
//     width: 290,
//     bottom: 0,
//     left: 0,
//     position: 'absolute',
//   },
// });

import { useState } from "react";
import {
  View,
  TextInput,
  Button,
  FlatList,
  Image,
  Text,
  TouchableOpacity,
} from "react-native";
import { searchMangaAniList } from "@/lib/anilist";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "../_layout";
import { useRouter } from "expo-router";
import { findMangaDexByAniList } from "@/lib/mangadex";

type Props = NativeStackScreenProps<RootStackParamList, "Search">;

export default function SearchScreen({ navigation }: Props) {
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<any[]>([]);

  function titleFor(t: {
    english?: string | null;
    romaji?: string | null;
    native?: string | null;
  }) {
    return t.english || t.romaji || t.native || "Manga";
  }

  const run = async () => {
    setLoading(true);
    try {
      const res = await searchMangaAniList(q);
      setItems(res);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, padding: 12, gap: 8 }}>
      <TextInput
        placeholder="Search manga..."
        value={q}
        onChangeText={setQ}
        style={{ borderWidth: 1, borderRadius: 8, padding: 10 }}
      />
      <Button
        title={loading ? "Searching..." : "Search"}
        onPress={run}
        disabled={loading || !q}
      />
      <FlatList
        data={items}
        keyExtractor={(it) => String(it.id)}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={async () => {
              const title = titleFor(item.title);
              const mdManga = await findMangaDexByAniList({
                title,
                anilistId: item.id,
              });
              if (!mdManga) {
                // navigate with AniList data only; your Manga screen can attempt a second-chance lookup
                navigation.navigate("Manga", {
                  anilistId: item.id,
                  title: title,
                });
                return;
              }

              navigation.navigate("Manga", {
                anilistId: item.id,
                title: title,
                mangadexId: mdManga.id,
              });
            }}
            style={{
              flexDirection: "row",
              gap: 12,
              paddingVertical: 10,
              alignItems: "center",
            }}
          >
            <Image
              source={{ uri: item.coverImage.large }}
              style={{ width: 64, height: 96, borderRadius: 6 }}
            />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "600" }}>
                {item.title.english || item.title.romaji || item.title.native}
              </Text>
              <Text numberOfLines={1} style={{ color: "#666", marginTop: 4 }}>
                {item.genres?.join(" · ")}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}
