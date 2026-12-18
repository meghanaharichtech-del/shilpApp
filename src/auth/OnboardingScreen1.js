import React, { useRef, useState, useCallback } from 'react'
import {
  StyleSheet,
  Text,
  View,
  ImageBackground,
  TouchableOpacity,
  Dimensions,
  Animated,
  Easing,
  AppState,
  FlatList,
  Modal,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect } from '@react-navigation/native'
import { theme } from '../utils/theme'
const { width } = Dimensions.get('window')

const DATA = [
{
  id: '1',
  title: 'Discover Spaces Worth Knowing',
  subtitle: 'Explore thoughtfully selected projects, properties, and opportunities in one place.',
  image: require('../assets/OnboardingScreenimg1.png'),
},
{
  id: '2',
  title: 'Everything You Need, All In One Place',
  subtitle: 'Browse project details, inventory, documents, and updates without the usual hassle.',
  image: require('../assets/OnboardingScreenimg3.png'),
},
{
  id: '3',
  title: 'Turn Properties Into Possibilities',
  subtitle: 'Find the right space, stay informed, and connect with the people who make it happen.',
  image: require('../assets/OnboardingScreenimg2.png'),
},
]

const OnboardingScreen1 = ({ navigation }) => {
  const flatListRef = useRef(null)
  const [currentIndex, setCurrentIndex] = useState(0)

  const [progress] = useState(() => new Animated.Value(0))
  const startProgress = useCallback(() => {
    progress.stopAnimation()
    progress.setValue(0)
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 3500,
      easing: Easing.linear,
      useNativeDriver: false,
    })
    animation.start(({ finished }) => {
      if (finished && navigation.isFocused() && AppState.currentState === 'active') {
        flatListRef.current?.scrollToIndex({ index: (currentIndex + 1) % DATA.length, animated: true })
      }
    })
    return () => animation.stop()
  }, [currentIndex, navigation, progress])

  useFocusEffect(useCallback(() => {
    let stop = startProgress()
    const subscription = AppState.addEventListener('change', state => {
      stop()
      if (state === 'active') stop = startProgress()
    })
    return () => { stop(); subscription.remove() }
  }, [startProgress]))

  const onMomentumScrollEnd = useCallback(event => {
    const index = Math.max(0, Math.min(DATA.length - 1, Math.round(event.nativeEvent.contentOffset.x / width)))
    if (index === currentIndex) startProgress()
    else setCurrentIndex(index)
  }, [currentIndex, startProgress])

  const handleButton = useCallback(() => {
    if (currentIndex === DATA.length - 1) {
      navigation.reset({
        index: 0,
        routes: [{ name: 'LoginScreen' }],
      })
    } else {
      progress.stopAnimation()
      const nextIndex = currentIndex + 1
      try {
        flatListRef.current?.scrollToIndex({ index: nextIndex, animated: true })
      } catch { startProgress() }
    }
  }, [currentIndex, navigation, progress, startProgress])

  const renderItem = useCallback(({ item }) => {
    return (
      <ImageBackground
        source={item.image}
        style={styles.backgroundImage}
        resizeMode="cover"
      >
        <SafeAreaView style={styles.safeArea} edges={['bottom']}>
          <View style={styles.textBlock}>
            <Text style={styles.heading}>{item.title}</Text>
            <Text style={styles.subheading}>{item.subtitle}</Text>
          </View>
        </SafeAreaView>
      </ImageBackground>
    )
  }, [])

  const keyExtractor = useCallback((item) => item.id, [])

  const getItemLayout = useCallback((_, index) => ({
    length: width,
    offset: width * index,
    index,
  }), [])

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent>
    <View style={styles.container}>
      <FlatList
        ref={flatListRef}
        data={DATA}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScrollBeginDrag={() => progress.stopAnimation()}
        onMomentumScrollEnd={onMomentumScrollEnd}
        getItemLayout={getItemLayout}
        scrollEventThrottle={16}
        bounces={false}
      />
      <SafeAreaView style={styles.overlayContainer} edges={['bottom']}>
        <View style={styles.dotsContainer}>
          {DATA.map((_, index) => (
            <View key={index} style={[styles.dot, currentIndex === index && styles.dotActive]}>
              {currentIndex === index && <Animated.View style={[styles.dotFill, {
                width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
              }]} />}
            </View>
          ))}
        </View>
        <TouchableOpacity
          style={styles.button}
          onPress={handleButton}
          activeOpacity={0.85}
        >
          <Text style={styles.buttonText}>
            {currentIndex === DATA.length - 1 ? 'Get Started' : 'Next'}
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    </View>
    </Modal>
  )
}

export default OnboardingScreen1

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },

  backgroundImage: {
    width,
    justifyContent: 'flex-end',
  },
  safeArea: {
    paddingHorizontal: 24,
  },

  textBlock: {
    marginBottom: 160,
    gap:16
  },

  heading: {
    fontSize: 24,
    fontFamily: theme.fonts.bold,
    color: '#121212',
    lineHeight: 32,
    // letterSpacing: -0.3,
  },

  subheading: {
    fontSize: 17,
    fontFamily: theme.fonts.regular,
    color: '#535353ff',
    lineHeight: 22,
  },

  overlayContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    paddingBottom: 16,
  },

  dotsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    gap: 8,
  },

  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.grayiconcolor,
  },

  dotActive: {
    width: 32,
    height: 8,
    borderRadius: 5,
    backgroundColor: theme.colors.grayiconcolor,
    overflow: 'hidden',
  },

  dotFill: { height: '100%', borderRadius: 5, backgroundColor: '#121212' },

  button: {
    backgroundColor: '#191919',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },

  buttonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontFamily: theme.fonts.semiBold,
    letterSpacing: 0.2,
  },
})

// import { StyleSheet, Text, View } from 'react-native'
// import React from 'react'

// const OnboardingScreen1 = () => {
//   return (
//     <View style={{flex:1, backgroundColor:"red"}}>
//       <Text>OnboardingScreen1</Text>
//     </View>
//   )
// }

// export default OnboardingScreen1

// const styles = StyleSheet.create({})