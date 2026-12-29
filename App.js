import React, { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  StatusBar,
  Image,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Keyboard,
  Modal,
  Pressable,
  BackHandler,
  Animated,
  PanResponder,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {
  Home,
  Search,
  Library,
  Heart,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronDown,
  ChevronLeft,
  Plus,
  MoreHorizontal,
  Music2,
  Sparkles,
  ListPlus,
  ListMusic,
  Trash2,
  X,
  Shuffle,
  Check,
  Repeat,
} from 'lucide-react-native';
import TrackPlayer, {
  AppKilledPlaybackBehavior,
  Capability,
  Event,
  RepeatMode,
  State,
  usePlaybackState,
  useProgress,
  useTrackPlayerEvents,
} from 'react-native-track-player';

const API_BASE_URL = 'https://jiosaavnapi-2w71.onrender.com';

function getImageUrl(image) {
  if (!image) return '';
  if (typeof image === 'string') return image;
  if (Array.isArray(image)) {
    const best =
      image.find(item => item.quality === '500x500') ||
      image.find(item => item.quality === '150x150') ||
      image[image.length - 1];
    return best?.url || '';
  }
  return image.url || '';
}

function normalizeSong(song) {
  return {
    id: String(song.id || song.songid || Math.random()),
    title: song.song || song.name || song.title || 'Unknown Song',
    artist:
      song.primary_artists ||
      song.artist ||
      song.artists ||
      'Unknown Artist',
    album: song.album || 'Unknown Album',
    albumUrl: song.album_url || song.albumUrl || '',
    albumId: String(song.albumid || song.album_id || ''),
    image: getImageUrl(song.image || song.thumbnail),
    mediaUrl:
      song.media_url ||
      song.downloadUrl?.[song.downloadUrl.length - 1]?.url ||
      song.mediaUrl ||
      '',
    duration: Number(song.duration) || 0,
  };
}

function toTrackPlayerItem(track, uniqueKey) {
  return {
    id: uniqueKey || String(track.id),
    trackId: String(track.id),
    url: track.mediaUrl,
    title: track.title,
    artist: track.artist,
    album: track.album || 'SoundSpace',
    artwork: track.image || undefined,
    duration: track.duration || undefined,
  };
}

function formatTime(seconds) {
  const value = Math.floor(seconds || 0);
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
}

function shuffleArray(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function Artwork({ uri, style, fallbackSize = 26 }) {
  if (uri) {
    return <Image source={{ uri }} style={style} />;
  }
  return (
    <View style={[style, styles.artFallback]}>
      <Music2 color="#C9C4C0" size={fallbackSize} />
    </View>
  );
}

function SwipeableSongRow({
  track,
  index,
  sourceList,
  compact,
  onRemove,
  onPlay,
  onOpenOptions,
  onSwipeRightAddNext,
  onSwipeLeftAddLiked,
}) {
  const translateX = useRef(new Animated.Value(0)).current;
  const callbacksRef = useRef({
    onSwipeRightAddNext,
    onSwipeLeftAddLiked,
  });

  useEffect(() => {
    callbacksRef.current = {
      onSwipeRightAddNext,
      onSwipeLeftAddLiked,
    };
  });

  const rightSwipeOpacity = translateX.interpolate({
    inputRange: [0, 24, 96],
    outputRange: [0, 0.55, 1],
    extrapolate: 'clamp',
  });

  const leftSwipeOpacity = translateX.interpolate({
    inputRange: [-96, -24, 0],
    outputRange: [1, 0.55, 0],
    extrapolate: 'clamp',
  });

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) =>
        Math.abs(gestureState.dx) > 14 &&
        Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, gestureState) => {
        const clamped = Math.max(-110, Math.min(gestureState.dx, 110));
        translateX.setValue(clamped);
      },
      onPanResponderRelease: (_, gestureState) => {
        const THRESHOLD = 65;
        if (gestureState.dx > THRESHOLD || gestureState.vx > 0.75) {
          Animated.timing(translateX, {
            toValue: 96,
            duration: 110,
            useNativeDriver: true,
          }).start(() => {
            callbacksRef.current.onSwipeRightAddNext();
            Animated.spring(translateX, {
              toValue: 0,
              useNativeDriver: true,
              friction: 7,
            }).start();
          });
        } else if (gestureState.dx < -THRESHOLD || gestureState.vx < -0.75) {
          Animated.timing(translateX, {
            toValue: -96,
            duration: 110,
            useNativeDriver: true,
          }).start(() => {
            callbacksRef.current.onSwipeLeftAddLiked();
            Animated.spring(translateX, {
              toValue: 0,
              useNativeDriver: true,
              friction: 7,
            }).start();
          });
        } else {
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
            friction: 7,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateX, {
          toValue: 0,
          useNativeDriver: true,
        }).start();
      },
    })
  ).current;

  return (
    <View style={styles.swipeRowWrapper}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.swipeColorOverlay,
          styles.swipeRightColour,
          { opacity: rightSwipeOpacity },
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.swipeColorOverlay,
          styles.swipeLeftColour,
          { opacity: leftSwipeOpacity },
        ]}
      />

      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.swipeRowForeground,
          { transform: [{ translateX }] },
        ]}
      >
        <TouchableOpacity
          style={[styles.songRow, compact && styles.songRowCompact]}
          activeOpacity={0.75}
          onPress={() => onPlay(track, index, sourceList)}
        >
          <Artwork uri={track.image} style={styles.songArtwork} fallbackSize={22} />

          <View style={styles.songMeta}>
            <Text numberOfLines={1} style={styles.songTitle}>
              {track.title}
            </Text>

            <Text numberOfLines={1} style={styles.songSubtitle}>
              {track.artist}
              {track.album ? ` · ${track.album}` : ''}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.rowIconButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            onPress={() => onOpenOptions(track, onRemove)}
          >
            <MoreHorizontal size={23} color="#999999" />
          </TouchableOpacity>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

export default function App() {
  const [navStack, setNavStack] = useState(['Home']);
  const activeTab = navStack[navStack.length - 1];

  const [showCreatePlaylistModal, setShowCreatePlaylistModal] = useState(false);
  const [queuePopupVisible, setQueuePopupVisible] = useState(false);

  const [sheetState, setSheetState] = useState({
    visible: false,
    track: null,
    playlist: null,
    onRemove: null,
    view: 'actions',
  });

  const [toastText, setToastText] = useState('');
  const toastAnim = useRef(new Animated.Value(0)).current;
  const toastTimerRef = useRef(null);

  const [query, setQuery] = useState('');
  const [songs, setSongs] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [searchSection, setSearchSection] = useState('Songs');
  const [selectedAlbum, setSelectedAlbum] = useState(null);
  const [albumTracks, setAlbumTracks] = useState([]);
  const [albumLoading, setAlbumLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [currentTrack, setCurrentTrack] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [queue, setQueue] = useState([]);
  const [playerLoading, setPlayerLoading] = useState(false);
  const [playerError, setPlayerError] = useState('');
  const [isLooping, setIsLooping] = useState(false);
  const [scrubProgress, setScrubProgress] = useState(null);

  const [likedSongs, setLikedSongs] = useState([]);
  const [recentSongs, setRecentSongs] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [storageLoaded, setStorageLoaded] = useState(false);

  const playbackState = usePlaybackState();
  const progress = useProgress(500);
  const isPlaying = playbackState.state === State.Playing;
  const isBuffering =
    playbackState.state === State.Buffering ||
    playbackState.state === State.Loading;

  const isPlayerReadyRef = useRef(false);
  const isPlayingRef = useRef(false);
  const searchRequestRef = useRef(0);
  const nextInsertOffsetRef = useRef(0);
  const nativeQueueBuildRef = useRef(0);

  const miniTitleSwipeX = useRef(new Animated.Value(0)).current;
  const playNextRef = useRef(() => {});
  const playPreviousRef = useRef(() => {});
  const goBackRef = useRef(() => false);
  const isLoopingRef = useRef(false);
  const currentTrackRef = useRef(null);
  const currentIndexRef = useRef(-1);
  const queueRef = useRef([]);

  const coverTranslateX = useRef(new Animated.Value(0)).current;
  const playerTranslateY = useRef(new Animated.Value(0)).current;

  const timelineWrapRef = useRef(null);
  const timelineWidthRef = useRef(1);
  const timelinePageXRef = useRef(0);
  const durationRef = useRef(0);
  const scrubProgressRef = useRef(null);
  const pendingSeekRef = useRef(null);

  useEffect(() => {
    isPlayingRef.current = Boolean(isPlaying);
  }, [isPlaying]);

  const ensurePlayerReady = async () => {
    if (isPlayerReadyRef.current) return;
    try {
      await TrackPlayer.setupPlayer();
    } catch (_) {
      // Already initialized on reload
    }
    await TrackPlayer.updateOptions({
      android: {
        appKilledPlaybackBehavior:
          AppKilledPlaybackBehavior.StopPlaybackAndRemoveNotification,
        alwaysPauseOnInterruption: true,
      },
      capabilities: [
        Capability.Play,
        Capability.Pause,
        Capability.SkipToNext,
        Capability.SkipToPrevious,
        Capability.SeekTo,
      ],
      compactCapabilities: [
        Capability.Play,
        Capability.Pause,
        Capability.SkipToNext,
      ],
      progressUpdateEventInterval: 1,
    });
    await TrackPlayer.setRepeatMode(
      isLoopingRef.current ? RepeatMode.Queue : RepeatMode.Off
    );
    isPlayerReadyRef.current = true;
  };

  useEffect(() => {
    ensurePlayerReady().catch(err => console.log('TrackPlayer setup error:', err));
  }, []);

  useTrackPlayerEvents(
    [Event.PlaybackActiveTrackChanged, Event.PlaybackError],
    async event => {
      if (event.type === Event.PlaybackError) {
        setPlayerError(event.message || 'Playback error');
        return;
      }

      if (event.type === Event.PlaybackActiveTrackChanged) {
        setPlayerError('');
        nextInsertOffsetRef.current = 0;

        const nextIdx =
          typeof event.index === 'number' ? event.index : currentIndexRef.current;
        const activeQueue = queueRef.current;
        const matchedTrack =
          (nextIdx >= 0 && activeQueue[nextIdx]) ||
          activeQueue.find(
            item => String(item.id) === String(event.track?.trackId || event.track?.id)
          );

        if (matchedTrack) {
          setCurrentIndex(nextIdx);
          setCurrentTrack(matchedTrack);
          currentIndexRef.current = nextIdx;
          currentTrackRef.current = matchedTrack;
          setRecentSongs(previous =>
            [
              matchedTrack,
              ...previous.filter(item => item.id !== matchedTrack.id),
            ].slice(0, 30)
          );
        }
      }
    }
  );

  useEffect(() => {
    const warmUpServer = async () => {
      try {
        await fetch(`${API_BASE_URL}/result/?query=test`);
      } catch (err) {
        console.log('Server warm-up failed:', err);
      }
    };
    warmUpServer();
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = message => {
    setToastText(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    Animated.spring(toastAnim, {
      toValue: 1,
      useNativeDriver: true,
      friction: 8,
      tension: 65,
    }).start();

    toastTimerRef.current = setTimeout(() => {
      Animated.timing(toastAnim, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }).start(() => setToastText(''));
    }, 2500);
  };

  const navigateTo = screen => {
    setNavStack(prev => {
      if (prev[prev.length - 1] === screen) return prev;
      return [...prev, screen];
    });
  };

  const switchMainTab = tabName => {
    if (tabName === 'Home') {
      setNavStack(['Home']);
    } else {
      setNavStack(['Home', tabName]);
    }
  };

  const closeSongOptions = () => {
    setSheetState(prev => ({ ...prev, visible: false }));
  };

  const goBack = () => {
    if (queuePopupVisible) {
      setQueuePopupVisible(false);
      return true;
    }
    if (sheetState.visible) {
      closeSongOptions();
      return true;
    }
    if (showCreatePlaylistModal) {
      setShowCreatePlaylistModal(false);
      setNewPlaylistName('');
      return true;
    }
    if (activeTab === 'Search' && selectedAlbum) {
      setSelectedAlbum(null);
      return true;
    }
    if (navStack.length > 1) {
      setNavStack(prev => prev.slice(0, -1));
      return true;
    }
    return false;
  };

  useEffect(() => {
    const loadSavedData = async () => {
      try {
        const [likes, recent, savedPlaylists] = await AsyncStorage.multiGet([
          'soundspace_liked',
          'soundspace_recent',
          'soundspace_playlists',
        ]);
        if (likes[1]) setLikedSongs(JSON.parse(likes[1]));
        if (recent[1]) setRecentSongs(JSON.parse(recent[1]));
        if (savedPlaylists[1]) setPlaylists(JSON.parse(savedPlaylists[1]));
      } catch (err) {
        console.log('Error loading saved music:', err);
      } finally {
        setStorageLoaded(true);
      }
    };
    loadSavedData();
  }, []);

  useEffect(() => {
    if (!storageLoaded) return;
    AsyncStorage.multiSet([
      ['soundspace_liked', JSON.stringify(likedSongs)],
      ['soundspace_recent', JSON.stringify(recentSongs)],
      ['soundspace_playlists', JSON.stringify(playlists)],
    ]).catch(err => console.log('Error saving music:', err));
  }, [likedSongs, recentSongs, playlists, storageLoaded]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', goBack);
    return () => subscription.remove();
  }, [
    queuePopupVisible,
    sheetState.visible,
    showCreatePlaylistModal,
    activeTab,
    selectedAlbum,
    navStack,
  ]);

  const handleSearch = async (searchText = query) => {
    const term = searchText.trim();
    if (!term) return;

    const requestId = ++searchRequestRef.current;

    navigateTo('Search');
    setLoading(true);
    setError('');

    try {
      const response = await fetch(
        `${API_BASE_URL}/result/?query=${encodeURIComponent(term)}`
      );

      if (!response.ok) {
        throw new Error('Music server unavailable');
      }

      const data = await response.json();

      const results = Array.isArray(data)
        ? data
        : data?.songs || data?.data?.songs || [];

      const formatted = results
        .map(normalizeSong)
        .filter(item => item.mediaUrl);

      const uniqueAlbums = [];
      const seenAlbums = new Set();

      results.forEach(item => {
        const albumName =
          typeof item.album === 'string'
            ? item.album
            : item.album?.name || item.album?.title || '';

        const albumUrl = item.album_url || item.albumUrl || '';
        const albumId = String(item.albumid || item.album_id || '');
        const albumKey = albumUrl || albumId || albumName;

        if (!albumName || !albumKey || seenAlbums.has(albumKey)) return;

        seenAlbums.add(albumKey);

        uniqueAlbums.push({
          id: albumId || albumKey,
          name: albumName,
          artist: item.primary_artists || item.artist || 'Unknown Artist',
          image: getImageUrl(item.image || item.thumbnail),
          albumUrl,
        });
      });

      if (requestId !== searchRequestRef.current) return;

      setSongs(formatted);
      setAlbums(uniqueAlbums);

      if (!formatted.length) {
        setError('No playable results. Try another search.');
      }
    } catch (err) {
      if (requestId !== searchRequestRef.current) return;

      console.log('Search error:', err);
      setSongs([]);
      setError('Could not load results. Please try again.');
    } finally {
      if (requestId === searchRequestRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (activeTab !== 'Search') return;

    const term = query.trim();

    if (!term) {
      searchRequestRef.current += 1;
      setSongs([]);
      setError('');
      setLoading(false);
      return;
    }

    const timer = setTimeout(() => {
      handleSearch(term);
    }, 500);

    return () => clearTimeout(timer);
  }, [query, activeTab]);

  const playTrack = async (track, index, sourceList = songs, openPlayerScreen = true) => {
    if (!track?.mediaUrl) {
      showToast('Audio link unavailable for this track');
      return;
    }
    const buildId = ++nativeQueueBuildRef.current;

    try {
      setPlayerLoading(true);
      setPlayerError('');
      nextInsertOffsetRef.current = 0;
      setScrubProgress(null);
      scrubProgressRef.current = null;
      pendingSeekRef.current = null;

      const nextQueue = sourceList?.length ? sourceList : [track];
      const resolvedIndex =
        index >= 0 ? index : nextQueue.findIndex(item => item.id === track.id);
      const safeIndex = resolvedIndex >= 0 ? resolvedIndex : 0;

      setQueue(nextQueue);
      setCurrentIndex(safeIndex);
      setCurrentTrack(track);
      queueRef.current = nextQueue;
      currentIndexRef.current = safeIndex;
      currentTrackRef.current = track;

      if (openPlayerScreen) {
        navigateTo('Player');
      }

      setRecentSongs(previous =>
        [track, ...previous.filter(item => item.id !== track.id)].slice(0, 30)
      );

      await ensurePlayerReady();
      if (buildId !== nativeQueueBuildRef.current) return;

      await TrackPlayer.reset();
      await TrackPlayer.add(
        nextQueue.map((item, idx) =>
          toTrackPlayerItem(item, `${item.id}-${idx}`)
        )
      );
      if (safeIndex > 0) {
        await TrackPlayer.skip(safeIndex);
      }
      await TrackPlayer.setRepeatMode(
        isLoopingRef.current ? RepeatMode.Queue : RepeatMode.Off
      );
      await TrackPlayer.play();
    } catch (err) {
      console.log('Playback error:', err);
      showToast('Unable to play this song');
    } finally {
      if (buildId === nativeQueueBuildRef.current) {
        setPlayerLoading(false);
      }
    }
  };

  const playTrackList = (tracks, { shuffle = false, label = 'Playlist' } = {}) => {
    const playable = (tracks || []).filter(item => item?.mediaUrl);
    if (!playable.length) {
      showToast(`No playable songs in ${label}`);
      return;
    }
    const ordered = shuffle ? shuffleArray(playable) : playable;
    playTrack(ordered[0], 0, ordered, true);
  };

  const playAlbumAll = () => {
    playTrackList(albumTracks, { shuffle: false, label: selectedAlbum?.name || 'Album' });
  };

  const shuffleAlbumAll = () => {
    playTrackList(albumTracks, { shuffle: true, label: selectedAlbum?.name || 'Album' });
  };

  const saveEntireAlbumAsPlaylist = () => {
    if (!selectedAlbum || !albumTracks.length) return;

    const albumTitle = (selectedAlbum.name || 'New Album').trim();
    const existingPlaylist = playlists.find(
      p => p.name.toLowerCase() === albumTitle.toLowerCase()
    );

    if (existingPlaylist) {
      const existingIds = new Set(existingPlaylist.songs.map(s => s.id));
      const newTracks = albumTracks.filter(t => !existingIds.has(t.id));

      if (!newTracks.length) {
        showToast(`Already saved in “${existingPlaylist.name}”`);
        return;
      }

      setPlaylists(previous =>
        previous.map(item =>
          item.id === existingPlaylist.id
            ? { ...item, songs: [...item.songs, ...newTracks] }
            : item
        )
      );

      showToast(`Added ${newTracks.length} songs to “${existingPlaylist.name}”`);
      return;
    }

    setPlaylists(previous => [
      {
        id: Date.now().toString(),
        name: albumTitle,
        songs: [...albumTracks],
      },
      ...previous,
    ]);

    showToast(`Added “${albumTitle}” to playlists`);
  };

  const playNext = async (openPlayerScreen = true) => {
    const activeQueue = queueRef.current;
    const idx = currentIndexRef.current;
    if (!activeQueue.length || idx < 0) return;

    const nextIndex = idx + 1;
    if (nextIndex < activeQueue.length) {
      if (openPlayerScreen) navigateTo('Player');
      try {
        await TrackPlayer.skipToNext();
        await TrackPlayer.play();
      } catch (_) {
        playTrack(activeQueue[nextIndex], nextIndex, activeQueue, openPlayerScreen);
      }
    } else if (isLoopingRef.current && activeQueue[0]) {
      if (openPlayerScreen) navigateTo('Player');
      try {
        await TrackPlayer.skip(0);
        await TrackPlayer.play();
      } catch (_) {
        playTrack(activeQueue[0], 0, activeQueue, openPlayerScreen);
      }
    } else {
      showToast('No next song in queue');
    }
  };

  const playPrevious = async (openPlayerScreen = true) => {
    const currentPos = progress.position || 0;
    if (currentPos > 3) {
      pendingSeekRef.current = {
        targetSeconds: 0,
        untilMs: Date.now() + 900,
      };
      await TrackPlayer.seekTo(0);
      await TrackPlayer.play();
      return;
    }
    const activeQueue = queueRef.current;
    const idx = currentIndexRef.current;
    const previousIndex = idx - 1;
    if (previousIndex >= 0 && activeQueue[previousIndex]) {
      if (openPlayerScreen) navigateTo('Player');
      try {
        await TrackPlayer.skipToPrevious();
        await TrackPlayer.play();
      } catch (_) {
        playTrack(
          activeQueue[previousIndex],
          previousIndex,
          activeQueue,
          openPlayerScreen
        );
      }
    } else {
      pendingSeekRef.current = {
        targetSeconds: 0,
        untilMs: Date.now() + 900,
      };
      await TrackPlayer.seekTo(0);
      await TrackPlayer.play();
    }
  };

  const toggleLoop = async () => {
    const next = !isLoopingRef.current;
    setIsLooping(next);
    isLoopingRef.current = next;
    try {
      await ensurePlayerReady();
      await TrackPlayer.setRepeatMode(next ? RepeatMode.Queue : RepeatMode.Off);
    } catch (err) {
      console.log('Repeat mode error:', err);
    }
    showToast(next ? 'Repeat loop enabled' : 'Repeat loop off');
  };

  const seekToRatio = async ratio => {
    const clamped = Math.max(0, Math.min(ratio, 1));
    const total = durationRef.current;
    if (total > 0) {
      const targetSeconds = clamped * total;
      pendingSeekRef.current = {
        targetSeconds,
        untilMs: Date.now() + 900,
      };
      await TrackPlayer.seekTo(targetSeconds);
    }
  };

  const computeRatioFromEvent = evt => {
    const width = Math.max(timelineWidthRef.current || 1, 1);
    const { locationX, pageX } = evt.nativeEvent;

    if (typeof pageX === 'number' && timelinePageXRef.current > 0) {
      return Math.max(0, Math.min((pageX - timelinePageXRef.current) / width, 1));
    }
    if (typeof locationX === 'number') {
      return Math.max(0, Math.min(locationX / width, 1));
    }
    return 0;
  };

  const measureTimeline = () => {
    if (timelineWrapRef.current?.measureInWindow) {
      timelineWrapRef.current.measureInWindow((x, _y, width) => {
        if (typeof x === 'number' && x >= 0) {
          timelinePageXRef.current = x;
        }
        if (typeof width === 'number' && width > 0) {
          timelineWidthRef.current = width;
        }
      });
    }
  };

  const timelinePanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: evt => {
        measureTimeline();
        const ratio = computeRatioFromEvent(evt);
        scrubProgressRef.current = ratio;
        setScrubProgress(ratio);
      },
      onPanResponderMove: evt => {
        const ratio = computeRatioFromEvent(evt);
        scrubProgressRef.current = ratio;
        setScrubProgress(ratio);
      },
      onPanResponderRelease: evt => {
        const releaseRatio =
          scrubProgressRef.current !== null
            ? scrubProgressRef.current
            : computeRatioFromEvent(evt);
        scrubProgressRef.current = null;
        setScrubProgress(null);
        seekToRatio(releaseRatio);
      },
      onPanResponderTerminate: () => {
        const lastRatio = scrubProgressRef.current;
        scrubProgressRef.current = null;
        setScrubProgress(null);
        if (lastRatio !== null) {
          seekToRatio(lastRatio);
        }
      },
    })
  ).current;

  useEffect(() => {
    playNextRef.current = () => playNext(false);
    playPreviousRef.current = () => playPrevious(false);
    goBackRef.current = goBack;
    isLoopingRef.current = isLooping;
    currentTrackRef.current = currentTrack;
    currentIndexRef.current = currentIndex;
    queueRef.current = queue;
  });

  useEffect(() => {
    if (activeTab === 'Player') {
      coverTranslateX.setValue(0);
      playerTranslateY.setValue(0);
    }
  }, [activeTab]);

  const coverPanResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) =>
        Math.abs(gestureState.dx) > 12 &&
        Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.3,
      onPanResponderMove: (_, gestureState) => {
        coverTranslateX.setValue(gestureState.dx * 0.45);
      },
      onPanResponderRelease: (_, gestureState) => {
        const SWIPE_THRESHOLD = 50;
        if (gestureState.dx > SWIPE_THRESHOLD || gestureState.vx > 0.65) {
          Animated.timing(coverTranslateX, {
            toValue: 140,
            duration: 120,
            useNativeDriver: true,
          }).start(() => {
            coverTranslateX.setValue(0);
            playPreviousRef.current();
          });
        } else if (
          gestureState.dx < -SWIPE_THRESHOLD ||
          gestureState.vx < -0.65
        ) {
          Animated.timing(coverTranslateX, {
            toValue: -140,
            duration: 120,
            useNativeDriver: true,
          }).start(() => {
            coverTranslateX.setValue(0);
            playNextRef.current();
          });
        } else {
          Animated.spring(coverTranslateX, {
            toValue: 0,
            useNativeDriver: true,
            friction: 7,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(coverTranslateX, {
          toValue: 0,
          useNativeDriver: true,
        }).start();
      },
    })
  ).current;

  const playerSwipeDownResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) =>
        gestureState.dy > 16 &&
        Math.abs(gestureState.dy) > Math.abs(gestureState.dx) * 1.5,
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) {
          playerTranslateY.setValue(gestureState.dy);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > 85 || gestureState.vy > 0.85) {
          Animated.timing(playerTranslateY, {
            toValue: 420,
            duration: 150,
            useNativeDriver: true,
          }).start(() => {
            playerTranslateY.setValue(0);
            goBackRef.current();
          });
        } else {
          Animated.spring(playerTranslateY, {
            toValue: 0,
            useNativeDriver: true,
            friction: 7,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(playerTranslateY, {
          toValue: 0,
          useNativeDriver: true,
        }).start();
      },
    })
  ).current;

  const miniTitlePanResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) =>
        Math.abs(gestureState.dx) > 12 &&
        Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.5,
      onPanResponderMove: (_, gestureState) => {
        miniTitleSwipeX.setValue(gestureState.dx * 0.45);
      },
      onPanResponderRelease: (_, gestureState) => {
        const SWIPE_THRESHOLD = 50;
        if (gestureState.dx > SWIPE_THRESHOLD) {
          Animated.timing(miniTitleSwipeX, {
            toValue: 90,
            duration: 120,
            useNativeDriver: true,
          }).start(() => {
            miniTitleSwipeX.setValue(0);
            playPreviousRef.current();
          });
        } else if (gestureState.dx < -SWIPE_THRESHOLD) {
          Animated.timing(miniTitleSwipeX, {
            toValue: -90,
            duration: 120,
            useNativeDriver: true,
          }).start(() => {
            miniTitleSwipeX.setValue(0);
            playNextRef.current();
          });
        } else {
          Animated.spring(miniTitleSwipeX, {
            toValue: 0,
            useNativeDriver: true,
            friction: 7,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(miniTitleSwipeX, {
          toValue: 0,
          useNativeDriver: true,
        }).start();
      },
    })
  ).current;

  const togglePlayback = async () => {
    const track = currentTrackRef.current;
    if (!track) return;
    if (isPlayingRef.current) {
      await TrackPlayer.pause();
    } else if (track.mediaUrl) {
      await TrackPlayer.play();
    }
  };

  const isLiked = track => likedSongs.some(item => item.id === track.id);

  const toggleLike = track => {
    const alreadyLiked = likedSongs.some(item => item.id === track.id);
    setLikedSongs(previous =>
      alreadyLiked
        ? previous.filter(item => item.id !== track.id)
        : [track, ...previous]
    );
    showToast(alreadyLiked ? 'Removed from Liked Songs' : 'Added to Liked Songs');
  };

  const addToLikedOnly = track => {
    const alreadyLiked = likedSongs.some(item => item.id === track.id);
    if (alreadyLiked) {
      showToast('Already in Liked Songs');
      return;
    }
    setLikedSongs(previous => [track, ...previous]);
    showToast('Added to Liked Songs');
  };

  const createPlaylist = () => {
    const name = newPlaylistName.trim();
    if (!name) {
      showToast('Enter a playlist name first');
      return;
    }
    setPlaylists(previous => [
      ...previous,
      { id: Date.now().toString(), name, songs: [] },
    ]);
    setNewPlaylistName('');
    setShowCreatePlaylistModal(false);
    Keyboard.dismiss();
    showToast(`Created playlist “${name}”`);
  };

  const deletePlaylist = id => {
    setPlaylists(previous => previous.filter(item => item.id !== id));
    showToast('Playlist deleted');
  };

  const openAlbum = async album => {
    if (!album.albumUrl) {
      showToast('Album link unavailable');
      return;
    }

    try {
      setSelectedAlbum(album);
      setAlbumTracks([]);
      setAlbumLoading(true);

      const response = await fetch(
        `${API_BASE_URL}/album/?query=${encodeURIComponent(album.albumUrl)}`
      );

      if (!response.ok) {
        throw new Error('Could not load album');
      }

      const data = await response.json();
      const results = Array.isArray(data)
        ? data
        : data?.songs || data?.data?.songs || [];

      const formatted = results
        .map(normalizeSong)
        .filter(track => track.mediaUrl);

      setAlbumTracks(formatted);

      if (!formatted.length) {
        showToast('No playable tracks found in this album');
      }
    } catch (err) {
      console.log('Album loading error:', err);
      showToast('Unable to load album');
    } finally {
      setAlbumLoading(false);
    }
  };

  const addToPlayNext = async track => {
    if (!track?.mediaUrl) {
      showToast('Audio link unavailable for this track');
      return;
    }

    if (!currentTrackRef.current) {
      playTrack(track, 0, [track], false);
      showToast('Added to Play Next');
      return;
    }

    const baseQueue = queueRef.current.length
      ? [...queueRef.current]
      : [currentTrackRef.current];
    const activeIdx = Math.max(currentIndexRef.current, 0);
    const insertAt = Math.min(
      activeIdx + 1 + nextInsertOffsetRef.current,
      baseQueue.length
    );
    const nextQueue = [...baseQueue];
    nextQueue.splice(insertAt, 0, track);
    nextInsertOffsetRef.current += 1;
    queueRef.current = nextQueue;
    setQueue(nextQueue);

    try {
      await ensurePlayerReady();
      await TrackPlayer.add(
        toTrackPlayerItem(track, `${track.id}-${Date.now()}`),
        insertAt
      );
    } catch (err) {
      console.log('TrackPlayer insert next error:', err);
    }

    showToast('Added to Play Next');
  };

  const addToQueue = async track => {
    if (!track?.mediaUrl) {
      showToast('Audio link unavailable for this track');
      return;
    }

    if (!currentTrackRef.current) {
      playTrack(track, 0, [track], false);
      showToast('Added to queue');
      return;
    }

    const baseQueue = queueRef.current.length
      ? [...queueRef.current]
      : [currentTrackRef.current];
    const nextQueue = [...baseQueue, track];
    queueRef.current = nextQueue;
    setQueue(nextQueue);

    try {
      await ensurePlayerReady();
      await TrackPlayer.add(
        toTrackPlayerItem(track, `${track.id}-${Date.now()}`)
      );
    } catch (err) {
      console.log('TrackPlayer append queue error:', err);
    }

    showToast('Added to queue');
  };

  const removeFromUpcomingQueue = async queueIndex => {
    if (queueIndex <= currentIndex) return;
    const nextQueue = queueRef.current.filter((_, idx) => idx !== queueIndex);
    queueRef.current = nextQueue;
    setQueue(nextQueue);
    try {
      await TrackPlayer.remove(queueIndex);
    } catch (err) {
      console.log('TrackPlayer remove error:', err);
    }
    showToast('Removed from queue');
  };

  const openSongOptions = (track, onRemove = null) => {
    setSheetState({
      visible: true,
      track,
      playlist: null,
      onRemove,
      view: 'actions',
    });
  };

  const openQuickAddOptions = track => {
    setSheetState({
      visible: true,
      track,
      playlist: null,
      onRemove: null,
      view: 'quickAdd',
    });
  };

  const openPlaylistOptions = playlist => {
    setSheetState({
      visible: true,
      track: null,
      playlist,
      onRemove: null,
      view: 'actions',
    });
  };

  const handleSelectPlaylistFromSheet = playlistId => {
    const track = sheetState.track;
    if (!track) return;

    const target = playlists.find(item => item.id === playlistId);
    if (target?.songs.some(song => song.id === track.id)) {
      closeSongOptions();
      showToast(`Already in “${target.name}”`);
      return;
    }

    setPlaylists(previous =>
      previous.map(item =>
        item.id === playlistId
          ? { ...item, songs: [...item.songs, track] }
          : item
      )
    );
    closeSongOptions();
    if (target) {
      showToast(`Added to “${target.name}”`);
    }
  };

  const renderPlayShuffleBar = (tracks, label) => {
    if (!tracks || !tracks.length) return null;
    return (
      <View style={styles.albumActionsRow}>
        <TouchableOpacity
          style={styles.albumPlayButton}
          activeOpacity={0.85}
          onPress={() => playTrackList(tracks, { shuffle: false, label })}
        >
          <Play color="#141414" size={18} fill="#141414" />
          <Text style={styles.albumPlayButtonText}>Play</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.albumSecondaryButton}
          activeOpacity={0.85}
          onPress={() => playTrackList(tracks, { shuffle: true, label })}
        >
          <Shuffle color="#F5F5F5" size={18} />
          <Text style={styles.albumSecondaryButtonText}>Shuffle</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderSongRow = (
    track,
    index,
    sourceList,
    compact = false,
    onRemove = null
  ) => (
    <SwipeableSongRow
      key={`${track.id}-${index}`}
      track={track}
      index={index}
      sourceList={sourceList}
      compact={compact}
      onRemove={onRemove}
      onPlay={playTrack}
      onOpenOptions={openSongOptions}
      onSwipeRightAddNext={() => addToPlayNext(track)}
      onSwipeLeftAddLiked={() => addToLikedOnly(track)}
    />
  );

  const renderSectionHeading = (title, action, onPress) => (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action ? (
        <TouchableOpacity
          onPress={onPress}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.sectionAction}>{action}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );

  const renderHome = () => {
    const heroTrack = recentSongs[0] || likedSongs[0] || null;
    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pageContent}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.eyebrow}>YOUR MUSIC, YOUR SPACE</Text>
            <Text style={styles.brand}>
              SoundSpace<Text style={styles.brandDot}>.</Text>
            </Text>
          </View>

          <TouchableOpacity
            style={styles.profileCircle}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            onPress={() => navigateTo('Library')}
          >
            <Music2 color="#F7F4F1" size={20} />
          </TouchableOpacity>
        </View>

        <View style={styles.greetingRow}>
          <View>
            <Text style={styles.greeting}>Listen now</Text>
            <Text style={styles.greetingSub}>A little something for your day.</Text>
          </View>
          <Sparkles color="#D0D0D0" size={22} />
        </View>

        <TouchableOpacity
          activeOpacity={0.92}
          style={styles.heroCard}
          onPress={() =>
            heroTrack ? navigateTo('Player') : navigateTo('Search')
          }
        >
          {heroTrack?.image ? (
            <Image source={{ uri: heroTrack.image }} style={styles.heroImage} />
          ) : (
            <LinearGradient
              colors={['#C85D69', '#7D3549', '#29232A']}
              style={styles.heroImage}
            />
          )}
          <LinearGradient
            colors={['transparent', 'rgba(15,12,15,0.25)', 'rgba(15,12,15,0.92)']}
            style={styles.heroShade}
          />
          <View style={styles.heroCopy}>
            <Text style={styles.heroKicker}>SOUNDSPACE SELECTS</Text>
            <Text style={styles.heroTitle}>
              {heroTrack ? heroTrack.title : 'Your next favourite song'}
            </Text>
            <Text style={styles.heroSubtitle}>
              {heroTrack ? heroTrack.artist : 'Search, discover and press play.'}
            </Text>
            <View style={styles.heroPlay}>
              <Play color="#242020" size={16} fill="#242020" />
              <Text style={styles.heroPlayText}>
                {heroTrack ? 'Continue listening' : 'Explore music'}
              </Text>
            </View>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.homeSearch}
          onPress={() => navigateTo('Search')}
        >
          <Search color="#77716D" size={19} />
          <Text style={styles.homeSearchText}>Search songs, artists and albums</Text>
        </TouchableOpacity>

        {recentSongs.length > 0 && (
          <>
            {renderSectionHeading('Recently played', 'See all', () =>
              navigateTo('Library')
            )}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalList}
            >
              {recentSongs.slice(0, 10).map((track, index) => (
                <TouchableOpacity
                  key={`${track.id}-${index}`}
                  style={styles.albumTile}
                  onPress={() => playTrack(track, index, recentSongs)}
                >
                  <View>
                    <Artwork
                      uri={track.image}
                      style={styles.albumTileImage}
                      fallbackSize={30}
                    />

                    <TouchableOpacity
                      style={styles.tileMoreButton}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      onPress={() =>
                        openSongOptions(track, () =>
                          setRecentSongs(previous =>
                            previous.filter(item => item.id !== track.id)
                          )
                        )
                      }
                    >
                      <MoreHorizontal size={19} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>

                  <Text numberOfLines={1} style={styles.albumTileTitle}>
                    {track.title}
                  </Text>

                  <Text numberOfLines={1} style={styles.albumTileSubtitle}>
                    {track.artist}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        {renderSectionHeading('Made for your mood', 'Explore', () =>
          navigateTo('Search')
        )}
        <View style={styles.moodGrid}>
          {[
            { title: 'The slow down', sub: 'Easy listening', colors: ['#D98B87', '#9C5264'], query: 'lofi chill' },
            { title: 'Desi energy', sub: 'Indian favourites', colors: ['#D49A61', '#9A593F'], query: 'Hindi hits' },
            { title: 'After hours', sub: 'Late night sounds', colors: ['#7777A8', '#41416F'], query: 'midnight songs' },
            { title: 'Good days', sub: 'Feel-good music', colors: ['#6F9A84', '#355E56'], query: 'feel good songs' },
          ].map(item => (
            <TouchableOpacity
              key={item.title}
              style={styles.moodCard}
              onPress={() => {
                setQuery(item.query);
                handleSearch(item.query);
              }}
            >
              <LinearGradient colors={item.colors} style={styles.moodGradient}>
                <Text style={styles.moodTitle}>{item.title}</Text>
                <Text style={styles.moodSubtitle}>{item.sub}</Text>
              </LinearGradient>
            </TouchableOpacity>
          ))}
        </View>

        {likedSongs.length > 0 && (
          <>
            {renderSectionHeading('Your favourites', 'See all', () =>
              navigateTo('Liked')
            )}
            {likedSongs.slice(0, 4).map((track, index) =>
              renderSongRow(track, index, likedSongs, true)
            )}
          </>
        )}
        <View style={{ height: 20 }} />
      </ScrollView>
    );
  };

  const renderSearch = () => (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.pageContent}
    >
      <TouchableOpacity
        onPress={goBack}
        style={styles.backLink}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <ChevronLeft color="#D0D0D0" size={20} />
        <Text style={styles.backLinkText}>
          {selectedAlbum ? 'Back to Albums' : 'Back'}
        </Text>
      </TouchableOpacity>

      {!selectedAlbum && (
        <>
          <Text style={styles.eyebrow}>FIND YOUR NEXT FAVOURITE</Text>
          <Text style={styles.pageTitle}>Search</Text>
          <Text style={styles.pageDescription}>Songs, artists, albums — it's all here.</Text>

          <View style={styles.searchField}>
            <Search color="#77716D" size={20} />
            <TextInput
              style={styles.searchInput}
              placeholder="What do you want to hear?"
              placeholderTextColor="#A29B96"
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => handleSearch()}
              returnKeyType="search"
            />
            {query.length > 0 && (
              <TouchableOpacity onPress={() => setQuery('')}>
                <Text style={styles.clearText}>×</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.segmentContainer}>
            {['Songs', 'Albums'].map(section => (
              <TouchableOpacity
                key={section}
                onPress={() => {
                  setSearchSection(section);
                  setSelectedAlbum(null);
                }}
                style={[
                  styles.segmentButton,
                  searchSection === section && styles.segmentButtonActive,
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    searchSection === section && styles.segmentTextActive,
                  ]}
                >
                  {section}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      {error && !selectedAlbum ? <Text style={styles.errorText}>{error}</Text> : null}
      {loading && !selectedAlbum ? (
        <ActivityIndicator color="#D0D0D0" size="large" style={{ marginTop: 28 }} />
      ) : null}

      {selectedAlbum ? (
        <View>
          <View style={styles.albumDetailHeader}>
            <Artwork
              uri={selectedAlbum.image}
              style={styles.albumDetailCover}
              fallbackSize={48}
            />
            <Text style={styles.albumDetailTitle}>{selectedAlbum.name}</Text>
            <Text style={styles.albumDetailArtist}>{selectedAlbum.artist}</Text>
            {!albumLoading && albumTracks.length > 0 && (
              <Text style={styles.albumDetailMeta}>
                Album · {albumTracks.length} {albumTracks.length === 1 ? 'song' : 'songs'}
              </Text>
            )}
          </View>

          {!albumLoading && albumTracks.length > 0 && (
            <View style={styles.albumActionsRow}>
              <TouchableOpacity
                style={styles.albumPlayButton}
                activeOpacity={0.85}
                onPress={playAlbumAll}
              >
                <Play color="#141414" size={18} fill="#141414" />
                <Text style={styles.albumPlayButtonText}>Play</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.albumSecondaryButton}
                activeOpacity={0.85}
                onPress={shuffleAlbumAll}
              >
                <Shuffle color="#F5F5F5" size={18} />
                <Text style={styles.albumSecondaryButtonText}>Shuffle</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.albumIconActionButton}
                activeOpacity={0.85}
                onPress={saveEntireAlbumAsPlaylist}
              >
                <ListPlus color="#F5F5F5" size={20} />
              </TouchableOpacity>
            </View>
          )}

          {albumLoading ? (
            <ActivityIndicator color="#D0D0D0" size="large" style={{ marginTop: 25 }} />
          ) : (
            albumTracks.map((track, index) =>
              renderSongRow(track, index, albumTracks)
            )
          )}
        </View>
      ) : searchSection === 'Songs' ? (
        <>
          {!loading && songs.length > 0 && (
            <>
              {renderSectionHeading(`Results for “${query}”`, `${songs.length} songs`)}
              {songs.map((track, index) => renderSongRow(track, index, songs))}
            </>
          )}

          {!loading && !songs.length && !error && (
            <View style={styles.searchEmpty}>
              <Search color="#C8C1BC" size={42} />
              <Text style={styles.emptyTitle}>Search the sound you love</Text>
              <Text style={styles.emptyDescription}>
                Try a song title, artist name or album.
              </Text>
            </View>
          )}
        </>
      ) : (
        <>
          {!loading && albums.length > 0 && (
            <>
              {renderSectionHeading(`Albums for “${query}”`, `${albums.length} albums`)}

              {albums.map(album => (
                <TouchableOpacity
                  key={album.id}
                  onPress={() => openAlbum(album)}
                  style={styles.songRow}
                >
                  <Artwork
                    uri={album.image}
                    style={styles.songArtwork}
                    fallbackSize={22}
                  />

                  <View style={styles.songMeta}>
                    <Text numberOfLines={1} style={styles.songTitle}>
                      {album.name}
                    </Text>
                    <Text numberOfLines={1} style={styles.songSubtitle}>
                      {album.artist}
                    </Text>
                  </View>

                  <ChevronDown
                    size={19}
                    color="#999999"
                    style={{ transform: [{ rotate: '-90deg' }] }}
                  />
                </TouchableOpacity>
              ))}
            </>
          )}

          {!loading && !albums.length && !error && (
            <View style={styles.searchEmpty}>
              <Music2 color="#C8C1BC" size={42} />
              <Text style={styles.emptyTitle}>No albums found</Text>
              <Text style={styles.emptyDescription}>
                Try searching for an artist or album name.
              </Text>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );

  const renderLibrary = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pageContent}>
      <TouchableOpacity
        onPress={goBack}
        style={styles.backLink}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <ChevronLeft color="#D0D0D0" size={20} />
        <Text style={styles.backLinkText}>Back</Text>
      </TouchableOpacity>

      <Text style={styles.eyebrow}>ALL YOUR MUSIC</Text>
      <Text style={styles.pageTitle}>Library</Text>
      <Text style={styles.pageDescription}>Your collection, just the way you like it.</Text>

      <View style={styles.libraryTopRow}>
        <TouchableOpacity
          style={styles.libraryFeature}
          onPress={() => navigateTo('Liked')}
        >
          <LinearGradient
            colors={['#555555', '#303030', '#171717']}
            style={styles.libraryFeatureGradient}
          >
            <Heart color="#FFFFFF" size={25} fill="#FFFFFF" />

            <View style={{ flex: 1 }}>
              <Text style={styles.libraryFeatureTitle}>Liked Songs</Text>
              <Text style={styles.libraryFeatureSubtitle}>
                {likedSongs.length} songs saved
              </Text>
            </View>

            <ChevronDown
              color="#FFFFFF"
              size={19}
              style={{ transform: [{ rotate: '-90deg' }] }}
            />
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.addPlaylistButton}
          onPress={() => setShowCreatePlaylistModal(true)}
          activeOpacity={0.8}
        >
          <Plus color="#FFFFFF" size={26} />
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Playlists</Text>

      {playlists.length === 0 ? (
        <View style={styles.inlineEmpty}>
          <Text style={styles.emptyDescription}>
            No playlists yet. Tap + to create one.
          </Text>
        </View>
      ) : (
        playlists.map(playlist => (
          <View key={playlist.id} style={styles.playlistRow}>
            <TouchableOpacity
              style={styles.playlistMain}
              onPress={() => navigateTo(`Playlist:${playlist.id}`)}
            >
              <View style={styles.playlistIcon}>
                <Music2 color="#C0C0C0" size={22} />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.playlistName}>{playlist.name}</Text>
                <Text style={styles.playlistCount}>
                  {playlist.songs.length} songs
                </Text>
              </View>
            </TouchableOpacity>

            {playlist.songs.length > 0 && (
              <>
                <TouchableOpacity
                  onPress={() =>
                    playTrackList(playlist.songs, {
                      shuffle: false,
                      label: playlist.name,
                    })
                  }
                  style={styles.rowIconButton}
                  hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                >
                  <Play color="#F5F5F5" size={18} fill="#F5F5F5" />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() =>
                    playTrackList(playlist.songs, {
                      shuffle: true,
                      label: playlist.name,
                    })
                  }
                  style={styles.rowIconButton}
                  hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                >
                  <Shuffle color="#D0D0D0" size={18} />
                </TouchableOpacity>
              </>
            )}

            <TouchableOpacity
              onPress={() => openPlaylistOptions(playlist)}
              style={styles.rowIconButton}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <MoreHorizontal color="#999999" size={22} />
            </TouchableOpacity>
          </View>
        ))
      )}
    </ScrollView>
  );

  const renderLiked = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pageContent}>
      <TouchableOpacity
        onPress={goBack}
        style={styles.backLink}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <ChevronLeft color="#D0D0D0" size={20} />
        <Text style={styles.backLinkText}>Back</Text>
      </TouchableOpacity>

      <Text style={styles.eyebrow}>YOUR PERSONAL COLLECTION</Text>
      <Text style={styles.pageTitle}>Liked Songs</Text>
      <Text style={styles.pageDescription}>{likedSongs.length} songs you love.</Text>

      {renderPlayShuffleBar(likedSongs, 'Liked Songs')}

      {likedSongs.length ? (
        likedSongs.map((track, index) =>
          renderSongRow(track, index, likedSongs, false, () =>
            setLikedSongs(previous =>
              previous.filter(item => item.id !== track.id)
            )
          )
        )
      ) : (
        <View style={styles.searchEmpty}>
          <Heart color="#C8C1BC" size={44} />
          <Text style={styles.emptyTitle}>Songs you love, all in one place</Text>
          <Text style={styles.emptyDescription}>
            Tap the heart beside a song to save it here.
          </Text>
        </View>
      )}
    </ScrollView>
  );

  const renderPlaylist = () => {
    const id = activeTab.replace('Playlist:', '');
    const playlist = playlists.find(item => item.id === id);
    const playlistTracks = playlist?.songs || [];
    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pageContent}>
        <TouchableOpacity
          onPress={goBack}
          style={styles.backLink}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ChevronLeft color="#D0D0D0" size={20} />
          <Text style={styles.backLinkText}>Back</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>YOUR PLAYLIST</Text>
        <Text style={styles.pageTitle}>{playlist?.name || 'Playlist'}</Text>
        <Text style={styles.pageDescription}>{playlistTracks.length} songs</Text>

        {renderPlayShuffleBar(playlistTracks, playlist?.name || 'Playlist')}

        {playlistTracks.map((track, index) =>
          renderSongRow(track, index, playlistTracks, false, () =>
            setPlaylists(previous =>
              previous.map(item =>
                item.id === playlist.id
                  ? {
                      ...item,
                      songs: item.songs.filter(song => song.id !== track.id),
                    }
                  : item
              )
            )
          )
        )}
        {playlist && playlistTracks.length === 0 ? (
          <Text style={styles.emptyDescription}>
            Add songs using the 3-dot button beside any track.
          </Text>
        ) : null}
      </ScrollView>
    );
  };

  const renderPlayer = () => {
    if (!currentTrack) {
      return (
        <View style={styles.playerEmpty}>
          <Music2 color="#B9B0AC" size={48} />
          <Text style={styles.emptyTitle}>Nothing playing yet</Text>
          <TouchableOpacity onPress={() => navigateTo('Search')}>
            <Text style={styles.sectionAction}>Find some music</Text>
          </TouchableOpacity>
        </View>
      );
    }

    const duration = progress.duration || currentTrack.duration || 0;
    durationRef.current = duration;

    const rawCurrentTime = progress.position || 0;
    const pending = pendingSeekRef.current;
    let effectiveCurrentTime = rawCurrentTime;

    if (pending) {
      const reachedTarget =
        Math.abs(rawCurrentTime - pending.targetSeconds) < 1.5;
      if (reachedTarget || Date.now() > pending.untilMs) {
        pendingSeekRef.current = null;
      } else {
        effectiveCurrentTime = pending.targetSeconds;
      }
    }

    const liveProgress =
      duration > 0 ? Math.min(Math.max(effectiveCurrentTime / duration, 0), 1) : 0;
    const displayProgress =
      scrubProgress !== null ? scrubProgress : liveProgress;
    const displayCurrentTime =
      scrubProgress !== null ? scrubProgress * duration : effectiveCurrentTime;

    return (
      <Animated.View
        {...playerSwipeDownResponder.panHandlers}
        style={[
          styles.playerGestureWrap,
          { transform: [{ translateY: playerTranslateY }] },
        ]}
      >
        <LinearGradient
          colors={['#3B3035', '#211D21', '#151416']}
          style={styles.playerScreen}
        >
          <View style={styles.playerHeader}>
            <TouchableOpacity
              style={styles.playerHeaderButton}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={goBack}
            >
              <ChevronDown color="#F8F4F1" size={25} />
            </TouchableOpacity>
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.playerEyebrow}>PLAYING FROM</Text>
              <Text style={styles.playerSource}>SoundSpace</Text>
            </View>
            <TouchableOpacity
              style={styles.playerHeaderButton}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => openSongOptions(currentTrack)}
            >
              <MoreHorizontal color="#F8F4F1" size={23} />
            </TouchableOpacity>
          </View>

          <View style={styles.playerArtworkWrap} {...coverPanResponder.panHandlers}>
            <Animated.View
              style={[
                styles.coverSwipeBox,
                { transform: [{ translateX: coverTranslateX }] },
              ]}
            >
              <Artwork
                uri={currentTrack.image}
                style={styles.playerArtwork}
                fallbackSize={70}
              />
            </Animated.View>
          </View>

          <View style={styles.playerTrackInfo}>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={2} style={styles.playerTrackTitle}>
                {currentTrack.title}
              </Text>
              <Text numberOfLines={1} style={styles.playerTrackArtist}>
                {currentTrack.artist}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => toggleLike(currentTrack)}
              style={styles.playerLike}
            >
              <Heart
                size={26}
                color={isLiked(currentTrack) ? '#F06B80' : '#D4C9C8'}
                fill={isLiked(currentTrack) ? '#F06B80' : 'transparent'}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.progressArea}>
            <View
              ref={timelineWrapRef}
              style={styles.progressTouchWrap}
              onLayout={e => {
                timelineWidthRef.current = e.nativeEvent.layout.width;
                measureTimeline();
              }}
              {...timelinePanResponder.panHandlers}
            >
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressValue,
                    { width: `${displayProgress * 100}%` },
                  ]}
                />
              </View>
              <View
                style={[
                  styles.progressThumb,
                  { left: `${displayProgress * 100}%` },
                ]}
              />
            </View>
            <View style={styles.timeRow}>
              <Text style={styles.timeText}>
                {formatTime(displayCurrentTime)}
              </Text>
              <Text style={styles.timeText}>
                -{formatTime(Math.max(duration - displayCurrentTime, 0))}
              </Text>
            </View>
          </View>

          <View style={styles.controlsSection}>
            <TouchableOpacity
              onPress={() => setQueuePopupVisible(true)}
              style={styles.queueButtonLeft}
              activeOpacity={0.75}
            >
              <ListMusic color="#C8BFC0" size={20} />
            </TouchableOpacity>

            <View style={styles.playerControls}>
              <TouchableOpacity
                onPress={() => playPrevious(false)}
                style={styles.controlButton}
                activeOpacity={0.75}
              >
                <SkipBack color="#F8F4F1" size={28} fill="#F8F4F1" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.mainPlayButton}
                onPress={togglePlayback}
                disabled={playerLoading}
                activeOpacity={0.85}
              >
                {playerLoading || isBuffering ? (
                  <ActivityIndicator color="#211D21" />
                ) : isPlaying ? (
                  <Pause color="#211D21" size={30} fill="#211D21" />
                ) : (
                  <Play
                    color="#211D21"
                    size={30}
                    fill="#211D21"
                    style={{ marginLeft: 2 }}
                  />
                )}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => playNext(false)}
                style={styles.controlButton}
                activeOpacity={0.75}
              >
                <SkipForward color="#F8F4F1" size={28} fill="#F8F4F1" />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={toggleLoop}
              style={[
                styles.loopButtonBelowLike,
                isLooping && styles.loopButtonActive,
              ]}
              activeOpacity={0.75}
            >
              <Repeat color={isLooping ? '#151416' : '#C8BFC0'} size={20} />
            </TouchableOpacity>
          </View>

          {playerError ? (
            <Text style={styles.playerError}>{playerError}</Text>
          ) : null}
          <Text style={styles.playerBottomText}>A moment, made yours.</Text>
        </LinearGradient>
      </Animated.View>
    );
  };

  const isPlayer = activeTab === 'Player';
  const isPlaylist = activeTab.startsWith('Playlist:');
  const toastBottomOffset = isPlayer ? 36 : currentTrack ? 148 : 80;
  const activeSheetItem = sheetState.track || sheetState.playlist;
  const upcomingQueueForModal =
    currentIndex >= 0
      ? queue
          .slice(currentIndex + 1)
          .map((item, idx) => ({ item, queueIndex: currentIndex + 1 + idx }))
      : [];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#090909" />

      <Modal
        visible={queuePopupVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setQueuePopupVisible(false)}
      >
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setQueuePopupVisible(false)}
        >
          <Pressable style={styles.bottomSheetContainer} onPress={() => {}}>
            <View style={styles.sheetDragHandle} />

            <View style={styles.sheetHeader}>
              <View style={styles.sheetPlaylistArtwork}>
                <ListMusic color="#F5F5F5" size={22} />
              </View>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={styles.sheetTrackTitle}>
                  Up Next in Queue
                </Text>
                <Text numberOfLines={1} style={styles.sheetTrackArtist}>
                  {upcomingQueueForModal.length}{' '}
                  {upcomingQueueForModal.length === 1 ? 'song' : 'songs'} queued
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setQueuePopupVisible(false)}
                style={styles.sheetCloseBtn}
              >
                <X color="#A0A0A0" size={20} />
              </TouchableOpacity>
            </View>

            <View style={styles.sheetDivider} />

            {upcomingQueueForModal.length === 0 ? (
              <View style={styles.queueEmptyBox}>
                <Text style={styles.sheetTrackArtist}>
                  No songs in queue. Swipe right on any song or use “Play next” / “Add to queue”.
                </Text>
              </View>
            ) : (
              <ScrollView style={{ maxHeight: 300 }}>
                {upcomingQueueForModal.map(({ item, queueIndex }, idx) => (
                  <View
                    key={`${item.id}-${queueIndex}`}
                    style={styles.queueItemRow}
                  >
                    <TouchableOpacity
                      style={styles.queueItemMain}
                      activeOpacity={0.75}
                      onPress={() => {
                        setQueuePopupVisible(false);
                        playTrack(item, queueIndex, queue, true);
                      }}
                    >
                      <Text style={styles.queueIndexText}>{idx + 1}</Text>
                      <Artwork
                        uri={item.image}
                        style={styles.sheetArtwork}
                        fallbackSize={20}
                      />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text numberOfLines={1} style={styles.sheetTrackTitle}>
                          {item.title}
                        </Text>
                        <Text numberOfLines={1} style={styles.sheetTrackArtist}>
                          {item.artist}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.sheetCloseBtn}
                      onPress={() => removeFromUpcomingQueue(queueIndex)}
                    >
                      <Trash2 color="#FF7A8A" size={19} />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={sheetState.visible}
        transparent
        animationType="slide"
        onRequestClose={closeSongOptions}
      >
        <Pressable style={styles.sheetBackdrop} onPress={closeSongOptions}>
          <Pressable style={styles.bottomSheetContainer} onPress={() => {}}>
            <View style={styles.sheetDragHandle} />

            {activeSheetItem && (
              <>
                <View style={styles.sheetHeader}>
                  {sheetState.track ? (
                    <Artwork
                      uri={sheetState.track.image}
                      style={styles.sheetArtwork}
                      fallbackSize={22}
                    />
                  ) : (
                    <View style={styles.sheetPlaylistArtwork}>
                      <Music2 color="#C0C0C0" size={22} />
                    </View>
                  )}

                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={styles.sheetTrackTitle}>
                      {sheetState.track ? sheetState.track.title : sheetState.playlist.name}
                    </Text>
                    <Text numberOfLines={1} style={styles.sheetTrackArtist}>
                      {sheetState.track
                        ? sheetState.track.artist
                        : `${sheetState.playlist.songs.length} songs`}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={closeSongOptions}
                    style={styles.sheetCloseBtn}
                  >
                    <X color="#A0A0A0" size={20} />
                  </TouchableOpacity>
                </View>

                <View style={styles.sheetDivider} />

                {sheetState.track && sheetState.view === 'quickAdd' ? (
                  <View style={styles.sheetActionsList}>
                    <TouchableOpacity
                      style={styles.sheetActionRow}
                      onPress={() => {
                        toggleLike(sheetState.track);
                        closeSongOptions();
                      }}
                    >
                      <Heart
                        size={22}
                        color={isLiked(sheetState.track) ? '#F06B80' : '#F5F5F5'}
                        fill={
                          isLiked(sheetState.track) ? '#F06B80' : 'transparent'
                        }
                      />
                      <Text style={styles.sheetActionText}>
                        {isLiked(sheetState.track)
                          ? 'Remove from liked songs'
                          : 'Add to liked songs'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.sheetActionRow}
                      onPress={() => {
                        if (!playlists.length) {
                          closeSongOptions();
                          setShowCreatePlaylistModal(true);
                        } else {
                          setSheetState(prev => ({ ...prev, view: 'playlists' }));
                        }
                      }}
                    >
                      <ListMusic color="#F5F5F5" size={22} />
                      <Text style={styles.sheetActionText}>
                        {playlists.length
                          ? 'Save to playlist'
                          : 'Create a playlist'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : sheetState.track && sheetState.view === 'actions' ? (
                  <View style={styles.sheetActionsList}>
                    <TouchableOpacity
                      style={styles.sheetActionRow}
                      onPress={() => {
                        addToPlayNext(sheetState.track);
                        closeSongOptions();
                      }}
                    >
                      <ListPlus color="#F5F5F5" size={22} />
                      <Text style={styles.sheetActionText}>Play next</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.sheetActionRow}
                      onPress={() => {
                        addToQueue(sheetState.track);
                        closeSongOptions();
                      }}
                    >
                      <ListMusic color="#F5F5F5" size={22} />
                      <Text style={styles.sheetActionText}>Add to queue</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.sheetActionRow}
                      onPress={() => {
                        if (!playlists.length) {
                          closeSongOptions();
                          setShowCreatePlaylistModal(true);
                        } else {
                          setSheetState(prev => ({ ...prev, view: 'playlists' }));
                        }
                      }}
                    >
                      <ListMusic color="#F5F5F5" size={22} />
                      <Text style={styles.sheetActionText}>
                        {playlists.length
                          ? 'Save to playlist'
                          : 'Create a playlist'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.sheetActionRow}
                      onPress={() => {
                        toggleLike(sheetState.track);
                        closeSongOptions();
                      }}
                    >
                      <Heart
                        size={22}
                        color={isLiked(sheetState.track) ? '#F06B80' : '#F5F5F5'}
                        fill={
                          isLiked(sheetState.track) ? '#F06B80' : 'transparent'
                        }
                      />
                      <Text style={styles.sheetActionText}>
                        {isLiked(sheetState.track)
                          ? 'Remove from liked songs'
                          : 'Add to liked songs'}
                      </Text>
                    </TouchableOpacity>

                    {sheetState.onRemove && (
                      <TouchableOpacity
                        style={styles.sheetActionRow}
                        onPress={() => {
                          sheetState.onRemove();
                          closeSongOptions();
                        }}
                      >
                        <Trash2 color="#FF7A8A" size={22} />
                        <Text
                          style={[styles.sheetActionText, { color: '#FF7A8A' }]}
                        >
                          Remove from this list
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ) : sheetState.track && sheetState.view === 'playlists' ? (
                  <View style={styles.sheetActionsList}>
                    <TouchableOpacity
                      style={styles.sheetActionRow}
                      onPress={() =>
                        setSheetState(prev => ({ ...prev, view: 'actions' }))
                      }
                    >
                      <ChevronLeft color="#D0D0D0" size={22} />
                      <Text
                        style={[styles.sheetActionText, { color: '#D0D0D0' }]}
                      >
                        Back
                      </Text>
                    </TouchableOpacity>

                    <ScrollView style={{ maxHeight: 230 }}>
                      {playlists.map(playlist => (
                        <TouchableOpacity
                          key={playlist.id}
                          style={styles.sheetActionRow}
                          onPress={() => handleSelectPlaylistFromSheet(playlist.id)}
                        >
                          <Music2 color="#C0C0C0" size={20} />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.sheetActionText}>
                              {playlist.name}
                            </Text>
                            <Text style={styles.sheetPlaylistCount}>
                              {playlist.songs.length} songs
                            </Text>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                ) : sheetState.playlist ? (
                  <View style={styles.sheetActionsList}>
                    <TouchableOpacity
                      style={styles.sheetActionRow}
                      onPress={() => {
                        const target = sheetState.playlist;
                        closeSongOptions();
                        playTrackList(target.songs, {
                          shuffle: false,
                          label: target.name,
                        });
                      }}
                    >
                      <Play color="#F5F5F5" size={22} fill="#F5F5F5" />
                      <Text style={styles.sheetActionText}>Play playlist</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.sheetActionRow}
                      onPress={() => {
                        const target = sheetState.playlist;
                        closeSongOptions();
                        playTrackList(target.songs, {
                          shuffle: true,
                          label: target.name,
                        });
                      }}
                    >
                      <Shuffle color="#F5F5F5" size={22} />
                      <Text style={styles.sheetActionText}>Shuffle playlist</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.sheetActionRow}
                      onPress={() => {
                        const target = sheetState.playlist;
                        closeSongOptions();
                        navigateTo(`Playlist:${target.id}`);
                      }}
                    >
                      <ListMusic color="#F5F5F5" size={22} />
                      <Text style={styles.sheetActionText}>View playlist</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.sheetActionRow}
                      onPress={() => {
                        const target = sheetState.playlist;
                        closeSongOptions();
                        deletePlaylist(target.id);
                      }}
                    >
                      <Trash2 color="#FF7A8A" size={22} />
                      <Text
                        style={[styles.sheetActionText, { color: '#FF7A8A' }]}
                      >
                        Delete playlist
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={showCreatePlaylistModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCreatePlaylistModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.playlistModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Playlist</Text>

              <TouchableOpacity
                onPress={() => {
                  setShowCreatePlaylistModal(false);
                  setNewPlaylistName('');
                  Keyboard.dismiss();
                }}
              >
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.modalDescription}>Give your playlist a name.</Text>

            <TextInput
              style={styles.modalInput}
              placeholder="Enter playlist name"
              placeholderTextColor="#888888"
              value={newPlaylistName}
              onChangeText={setNewPlaylistName}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={createPlaylist}
            />

            <TouchableOpacity
              style={styles.modalCreateButton}
              onPress={createPlaylist}
              activeOpacity={0.8}
            >
              <Text style={styles.modalCreateText}>Create Playlist</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalCancelButton}
              onPress={() => {
                setShowCreatePlaylistModal(false);
                setNewPlaylistName('');
                Keyboard.dismiss();
              }}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <View style={styles.content}>
        {activeTab === 'Home' && renderHome()}
        {activeTab === 'Search' && renderSearch()}
        {activeTab === 'Library' && renderLibrary()}
        {activeTab === 'Liked' && renderLiked()}
        {isPlaylist && renderPlaylist()}
        {isPlayer && renderPlayer()}
      </View>

      {toastText ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.toastBanner,
            {
              bottom: toastBottomOffset,
              opacity: toastAnim,
              transform: [
                {
                  translateY: toastAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [16, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.toastIconCircle}>
            <Check color="#141414" size={14} strokeWidth={3} />
          </View>
          <Text numberOfLines={1} style={styles.toastText}>
            {toastText}
          </Text>
        </Animated.View>
      ) : null}

      {currentTrack && !isPlayer && (
        <View style={styles.miniPlayer}>
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => navigateTo('Player')}
          >
            <Artwork
              uri={currentTrack.image}
              style={styles.miniArtwork}
              fallbackSize={18}
            />
          </TouchableOpacity>

          <View style={styles.miniSwipeClip} {...miniTitlePanResponder.panHandlers}>
            <Animated.View
              style={{ transform: [{ translateX: miniTitleSwipeX }] }}
            >
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => navigateTo('Player')}
              >
                <Text numberOfLines={1} style={styles.miniTitle}>
                  {currentTrack.title}
                </Text>
                <Text numberOfLines={1} style={styles.miniArtist}>
                  {currentTrack.artist}
                </Text>
              </TouchableOpacity>
            </Animated.View>
          </View>

          <TouchableOpacity
            onPress={() => openQuickAddOptions(currentTrack)}
            style={styles.miniPlusButton}
            activeOpacity={0.8}
          >
            <Plus color="#F7F1ED" size={19} />
          </TouchableOpacity>

          <TouchableOpacity onPress={togglePlayback} style={styles.miniControl}>
            {isPlaying ? (
              <Pause color="#262122" size={20} fill="#262122" />
            ) : (
              <Play color="#262122" size={20} fill="#262122" />
            )}
          </TouchableOpacity>
        </View>
      )}

      {!isPlayer && (
        <View style={styles.bottomNav}>
          {[
            { name: 'Home', Icon: Home },
            { name: 'Search', Icon: Search },
            { name: 'Library', Icon: Library },
          ].map(({ name, Icon }) => (
            <TouchableOpacity
              key={name}
              style={styles.navItem}
              onPress={() => switchMainTab(name)}
            >
              <Icon
                size={21}
                color={
                  activeTab === name ||
                  (isPlaylist && name === 'Library') ||
                  (activeTab === 'Liked' && name === 'Library')
                    ? '#D0D0D0'
                    : '#8F8883'
                }
              />
              <Text
                style={[
                  styles.navText,
                  (activeTab === name ||
                    (isPlaylist && name === 'Library') ||
                    (activeTab === 'Liked' && name === 'Library')) &&
                    styles.navTextActive,
                ]}
              >
                {name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#090909' },
  content: { flex: 1 },
  pageContent: { paddingHorizontal: 22, paddingTop: 44, paddingBottom: 28 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 30 },
  eyebrow: { color: '#A29A94', fontSize: 10, letterSpacing: 2.2, fontWeight: '700', marginBottom: 7 },
  brand: { color: '#F5F5F5', fontSize: 29, fontWeight: '800', letterSpacing: -1.2 },
  brandDot: { color: '#D0D0D0' },
  profileCircle: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#302A2B', alignItems: 'center', justifyContent: 'center' },
  greetingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 17 },
  greeting: { color: '#F5F5F5', fontSize: 25, fontWeight: '800', letterSpacing: -0.7 },
  greetingSub: { color: '#8E8782', fontSize: 13, marginTop: 5 },
  heroCard: { height: 310, borderRadius: 23, overflow: 'hidden', backgroundColor: '#6E424B', marginBottom: 18 },
  heroImage: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  heroShade: { ...StyleSheet.absoluteFillObject },
  heroCopy: { position: 'absolute', left: 21, right: 21, bottom: 22 },
  heroKicker: { color: '#F7DADD', fontSize: 10, letterSpacing: 2, fontWeight: '800', marginBottom: 9 },
  heroTitle: { color: '#fff', fontSize: 27, lineHeight: 32, fontWeight: '800', letterSpacing: -0.6 },
  heroSubtitle: { color: '#F2E8E8', fontSize: 13, marginTop: 6 },
  heroPlay: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F8F4F1', borderRadius: 22, paddingHorizontal: 14, paddingVertical: 10, marginTop: 17 },
  heroPlayText: { color: '#282324', fontSize: 12, fontWeight: '700' },
  homeSearch: { height: 49, borderRadius: 13, backgroundColor: '#242424', paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 27 },
  homeSearchText: { color: '#89817C', fontSize: 13 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, marginBottom: 13 },
  sectionTitle: { color: '#F5F5F5', fontSize: 20, fontWeight: '800', letterSpacing: -0.5 },
  sectionAction: { color: '#D0D0D0', fontSize: 12, fontWeight: '700' },
  horizontalList: { paddingRight: 10, gap: 13, paddingBottom: 7 },
  albumTile: { width: 126 },
  albumTileImage: { width: 126, height: 126, borderRadius: 13, backgroundColor: '#292929', marginBottom: 8 },
  tileMoreButton: { position: 'absolute', right: 6, top: 6, backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 18, padding: 4 },
  albumTileTitle: { color: '#F5F5F5', fontSize: 12, fontWeight: '700' },
  albumTileSubtitle: { color: '#A0A0A0', fontSize: 11, marginTop: 3 },
  moodGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  moodCard: { width: '48.5%', height: 112, borderRadius: 16, overflow: 'hidden', marginBottom: 11 },
  moodGradient: { flex: 1, justifyContent: 'flex-end', padding: 14 },
  moodTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },
  moodSubtitle: { color: '#F8EDEC', fontSize: 11, marginTop: 4 },
  pageTitle: { color: '#F5F5F5', fontSize: 34, fontWeight: '800', letterSpacing: -1.2, marginBottom: 5 },
  pageDescription: { color: '#A0A0A0', fontSize: 13, marginBottom: 23 },
  searchField: { height: 54, backgroundColor: '#242424', borderRadius: 14, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, gap: 10 },
  searchInput: { flex: 1, color: '#F5F5F5', fontSize: 14, paddingVertical: 0 },
  clearText: { color: '#89817C', fontSize: 25, paddingHorizontal: 4 },
  segmentContainer: { flexDirection: 'row', backgroundColor: '#EAE7E3', borderRadius: 12, padding: 4, marginTop: 18, marginBottom: 18 },
  segmentButton: { flex: 1, paddingVertical: 11, borderRadius: 9, alignItems: 'center', backgroundColor: 'transparent' },
  segmentButtonActive: { backgroundColor: '#302A2B' },
  segmentText: { color: '#77716D', fontWeight: '700', fontSize: 13 },
  segmentTextActive: { color: '#FFFFFF' },
  errorText: { color: '#D0D0D0', fontSize: 13, marginTop: 15, textAlign: 'center' },
  swipeRowWrapper: { position: 'relative', justifyContent: 'center', overflow: 'hidden' },
  swipeColorOverlay: { ...StyleSheet.absoluteFillObject },
  swipeRightColour: { backgroundColor: '#1F4E46' },
  swipeLeftColour: { backgroundColor: '#5C2232' },
  swipeRowForeground: { backgroundColor: '#090909' },
  songRow: { minHeight: 72, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#303030', gap: 11, paddingVertical: 9 },
  songRowCompact: { minHeight: 65 },
  songArtwork: { width: 51, height: 51, borderRadius: 9, backgroundColor: '#292929' },
  artFallback: { alignItems: 'center', justifyContent: 'center' },
  songMeta: { flex: 1, minWidth: 0 },
  songTitle: { color: '#F5F5F5', fontSize: 13, fontWeight: '700' },
  songSubtitle: { color: '#A0A0A0', fontSize: 11, marginTop: 5 },
  rowIconButton: { width: 34, height: 38, alignItems: 'center', justifyContent: 'center' },
  searchEmpty: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 25, paddingTop: 80 },
  emptyTitle: { color: '#F5F5F5', fontSize: 16, fontWeight: '800', textAlign: 'center', marginTop: 15 },
  emptyDescription: { color: '#A0A0A0', fontSize: 12, textAlign: 'center', marginTop: 7, lineHeight: 18 },
  albumDetailHeader: { alignItems: 'center', marginTop: 4, marginBottom: 20 },
  albumDetailCover: { width: 195, height: 195, borderRadius: 18, backgroundColor: '#292929', marginBottom: 16 },
  albumDetailTitle: { color: '#F5F5F5', fontSize: 24, fontWeight: '800', letterSpacing: -0.6, textAlign: 'center' },
  albumDetailArtist: { color: '#A0A0A0', fontSize: 13, marginTop: 5, textAlign: 'center' },
  albumDetailMeta: { color: '#7D7672', fontSize: 11, fontWeight: '700', marginTop: 6 },
  albumActionsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 18 },
  albumPlayButton: { flex: 1, height: 46, borderRadius: 23, backgroundColor: '#F5F5F5', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  albumPlayButtonText: { color: '#141414', fontSize: 14, fontWeight: '800' },
  albumSecondaryButton: { flex: 1, height: 46, borderRadius: 23, backgroundColor: '#242424', borderWidth: 1, borderColor: '#3A3A3A', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  albumSecondaryButtonText: { color: '#F5F5F5', fontSize: 14, fontWeight: '700' },
  albumIconActionButton: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#242424', borderWidth: 1, borderColor: '#3A3A3A', alignItems: 'center', justifyContent: 'center' },
  toastBanner: { position: 'absolute', left: 18, right: 18, backgroundColor: '#1E1E1E', borderRadius: 14, borderWidth: 1, borderColor: '#383838', paddingVertical: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 11, elevation: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.45, shadowRadius: 10 },
  toastIconCircle: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#F5F5F5', alignItems: 'center', justifyContent: 'center' },
  toastText: { flex: 1, color: '#F5F5F5', fontSize: 13, fontWeight: '700' },
  libraryFeatureGradient: { minHeight: 105, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 15 },
  libraryFeatureTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  libraryFeatureSubtitle: { color: '#F7DDE1', fontSize: 12, marginTop: 5 },
  inlineEmpty: { paddingVertical: 15 },
  playlistRow: { flexDirection: 'row', alignItems: 'center', minHeight: 70, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#303030' },
  playlistMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  playlistIcon: { width: 48, height: 48, borderRadius: 10, backgroundColor: '#F0E5E5', alignItems: 'center', justifyContent: 'center' },
  playlistName: { color: '#F5F5F5', fontSize: 14, fontWeight: '700' },
  playlistCount: { color: '#A0A0A0', fontSize: 11, marginTop: 5 },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 18 },
  backLinkText: { color: '#D0D0D0', fontSize: 14, fontWeight: '700' },
  playerGestureWrap: { flex: 1 },
  playerScreen: { flex: 1, paddingHorizontal: 25, paddingTop: 40, paddingBottom: 28, justifyContent: 'space-between' },
  playerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  playerHeaderButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.09)', alignItems: 'center', justifyContent: 'center' },
  playerEyebrow: { color: '#B9AEB0', fontSize: 9, letterSpacing: 1.7, fontWeight: '700' },
  playerSource: { color: '#F7F1EF', fontSize: 13, fontWeight: '700', marginTop: 3 },
  playerArtworkWrap: { width: '100%', maxWidth: 350, alignSelf: 'center', overflow: 'hidden', borderRadius: 13, marginVertical: 18 },
  coverSwipeBox: { width: '100%' },
  playerArtwork: { width: '100%', aspectRatio: 1, borderRadius: 13, backgroundColor: '#463B3D', elevation: 16 },
  playerTrackInfo: { flexDirection: 'row', alignItems: 'center', gap: 15, marginTop: 8 },
  playerTrackTitle: { color: '#FFF9F6', fontSize: 22, lineHeight: 27, fontWeight: '800', letterSpacing: -0.5 },
  playerTrackArtist: { color: '#C4B9B8', fontSize: 14, marginTop: 6 },
  playerLike: { padding: 7 },
  progressArea: { marginTop: 23 },
  progressTouchWrap: { height: 26, justifyContent: 'center', position: 'relative' },
  progressTrack: { height: 4, backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: 5, overflow: 'hidden' },
  progressValue: { height: 4, backgroundColor: '#F5EDE9', borderRadius: 5 },
  progressThumb: { position: 'absolute', width: 12, height: 12, borderRadius: 6, backgroundColor: '#F7F1ED', marginLeft: -6, top: 7 },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  timeText: { color: '#B7ACAA', fontSize: 10, fontVariant: ['tabular-nums'] },
  controlsSection: { position: 'relative', alignItems: 'center', justifyContent: 'center', marginTop: 22, paddingLeft: 44, paddingRight: 44 },
  playerControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18 },
  controlButton: { padding: 7 },
  queueButtonLeft: { position: 'absolute', left: -4, width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  loopButtonBelowLike: { position: 'absolute', right: -4, width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  loopButtonActive: { backgroundColor: '#F7F1ED' },
  mainPlayButton: { width: 68, height: 68, borderRadius: 34, backgroundColor: '#F7F1ED', alignItems: 'center', justifyContent: 'center' },
  playerBottomText: { color: '#8E8284', fontSize: 11, textAlign: 'center', marginTop: 17 },
  playerError: { color: '#FF9BA8', fontSize: 12, textAlign: 'center', marginTop: 10 },
  playerEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#090909' },
  miniPlayer: { minHeight: 63, backgroundColor: '#302A2B', marginHorizontal: 10, marginBottom: 7, borderRadius: 13, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 7 },
  miniSwipeClip: { flex: 1, minWidth: 0, overflow: 'hidden', justifyContent: 'center' },
  miniArtwork: { width: 43, height: 43, borderRadius: 7, backgroundColor: '#55484A' },
  miniTitle: { color: '#FFF9F6', fontSize: 12, fontWeight: '700' },
  miniArtist: { color: '#C3B8B6', fontSize: 10, marginTop: 3 },
  miniPlusButton: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  miniControl: { width: 37, height: 37, borderRadius: 19, backgroundColor: '#F7F1ED', alignItems: 'center', justifyContent: 'center' },
  bottomNav: { height: 67, backgroundColor: '#111111', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#2B2B2B', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingBottom: 4 },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  navText: { color: '#928A85', fontSize: 10, fontWeight: '600' },
  navTextActive: { color: '#D0D0D0', fontWeight: '800' },
  libraryTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 27 },
  libraryFeature: { flex: 1, borderRadius: 18, overflow: 'hidden', marginBottom: 0 },
  addPlaylistButton: { width: 55, height: 55, borderRadius: 16, backgroundColor: '#303030', borderWidth: 1, borderColor: '#555555', alignItems: 'center', justifyContent: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.78)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 25 },
  playlistModal: { width: '100%', backgroundColor: '#1C1C1C', borderRadius: 22, padding: 22, borderWidth: 1, borderColor: '#383838' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { color: '#FFFFFF', fontSize: 21, fontWeight: '800' },
  modalClose: { color: '#AAAAAA', fontSize: 21, padding: 5 },
  modalDescription: { color: '#999999', fontSize: 13, marginTop: 9, marginBottom: 20 },
  modalInput: { height: 50, backgroundColor: '#292929', borderRadius: 12, paddingHorizontal: 15, color: '#FFFFFF', fontSize: 14, borderWidth: 1, borderColor: '#444444' },
  modalCreateButton: { height: 49, backgroundColor: '#555555', borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
  modalCreateText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  modalCancelButton: { alignItems: 'center', paddingTop: 16 },
  modalCancelText: { color: '#AAAAAA', fontSize: 13, fontWeight: '600' },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.68)', justifyContent: 'flex-end' },
  bottomSheetContainer: { backgroundColor: '#1E1E1E', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 34, borderTopWidth: 1, borderColor: '#333333' },
  sheetDragHandle: { width: 38, height: 4, borderRadius: 2, backgroundColor: '#555555', alignSelf: 'center', marginBottom: 16 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  sheetArtwork: { width: 48, height: 48, borderRadius: 8, backgroundColor: '#2E2E2E' },
  sheetPlaylistArtwork: { width: 48, height: 48, borderRadius: 8, backgroundColor: '#302A2B', alignItems: 'center', justifyContent: 'center' },
  sheetTrackTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  sheetTrackArtist: { color: '#A0A0A0', fontSize: 12, marginTop: 3 },
  sheetCloseBtn: { padding: 6 },
  sheetDivider: { height: StyleSheet.hairlineWidth, backgroundColor: '#343434', marginBottom: 6 },
  sheetActionsList: { paddingTop: 4 },
  sheetActionRow: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14 },
  sheetActionText: { color: '#F5F5F5', fontSize: 15, fontWeight: '600' },
  sheetPlaylistCount: { color: '#8E8782', fontSize: 11, marginTop: 2 },
  queueEmptyBox: { paddingVertical: 22, alignItems: 'center' },
  queueItemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#2E2E2E', gap: 8 },
  queueItemMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11, minWidth: 0 },
  queueIndexText: { width: 18, color: '#A0A0A0', fontSize: 12, fontWeight: '700', textAlign: 'center' },
});
