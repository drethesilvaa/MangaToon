import { useEffect, useState } from "react";
import { View, ActivityIndicator, FlatList, Image } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { getAtHome, buildPageUrls } from "@/lib/mangadex";
import { RootStackParamList } from "@/app/_layout";

type Props = NativeStackScreenProps<RootStackParamList, "Reader">;

export default function ReaderScreen({ route }: Props) {
  const { chapterId } = route.params;
  const [urls, setUrls] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const ah = await getAtHome(chapterId);
        setUrls(buildPageUrls(ah, true)); // data-saver
      } finally {
        setLoading(false);
      }
    })();
  }, [chapterId]);

  if (loading)
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator />
      </View>
    );

    console.log(urls)

  return (
    <FlatList
      data={urls}
      keyExtractor={(u) => u}
      renderItem={({ item }) => (
        <Image
          source={{ uri: item }}
          style={{ width: "100%", height: undefined, aspectRatio: 0.7 }}
          resizeMode="contain"
        />
      )}
    />
  );
}
