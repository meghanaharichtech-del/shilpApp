import { useFocusEffect } from "@react-navigation/native";
import ProjectFiltersModal from "../components/ProjectFiltersModal";
import { apiRequest, apiError } from "../utils/brokerApi";
import {
  categoryChipColors,
  statusChipColors,
} from "../utils/propertyChipColors";
import {
  loadCurrentProjects,
  paginateProjects,
} from "../utils/currentProjects";
import { projectRequestCache } from "../utils/requestCache";
import { formatPropertyPrice } from "../utils/propertyPrice";
import { resolveMediaUrl } from "../utils/mediaUrl";
import FavoriteHeartOverlay from "../components/FavoriteHeartOverlay";
import FavoriteHeartButton from "../components/FavoriteHeartButton";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  MapPin,
  Search,
  Heart,
  SlidersHorizontal,
  Plus,
  WifiOff,
  X,
} from "lucide-react-native";
import axios from "axios";
import { PROJECTS_API, BANNERS_API } from "../utils/ApiHelper";
import { theme } from "../utils/theme";
import { isDebug, StorageUtils } from "../utils/StorageUtils";
import NotificationBadge from "../components/NotificationBadge";
import { useNotifications } from "../context/NotificationContext";
import { useDataRefresh } from "../context/DataRefreshContext";
import { SafeAreaView } from "react-native-safe-area-context";

const FALLBACK_IMAGE = require("../assets/defaultnoimg.png");
const BANNER_AUTO_SLIDE_DURATION = 3500;
const ACTIVE_DOT_WIDTH = 28;
const PAGE_SIZE = 20;
const firstImage = (project) =>
  project?.bannerImage ||
  project?.gallery?.[0] ||
  project?.elevationGallery?.[0] ||
  null;

const imageSource = (imagePath) => {
  const uri = resolveMediaUrl(imagePath);
  return uri ? { uri } : FALLBACK_IMAGE;
};

const statusLabel = (status) => {
  if (!status) return "Available";
  return status
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

const HomeScreen = ({ navigation, route, searchMode = false }) => {
  const { unreadCount } = useNotifications();
  const { refreshVersion } = useDataRefresh();
  const workingArea = searchMode ? route?.params?.workingArea : undefined;
  const [projects, setProjects] = useState([]);
  const [banners, setBanners] = useState([]);
  const [bannerError, setBannerError] = useState("");
  const bannerRequest = useRef(0);
  const [pagination, setPagination] = useState(null);
  const [query, setQuery] = useState(route?.params?.query || "");

  const requestRef = useRef(0);
  const abortRef = useRef(null);
  const loadingMoreRef = useRef(false);
  const [activeCategory, setActiveCategory] = useState("All");
  const [sortOption, setSortOption] = useState("newest");
  const [statusFilter, setStatusFilter] = useState(() =>
    searchMode ? route?.params?.status || "all" : "all",
  );
  const [showFilters, setShowFilters] = useState(() =>
    Boolean(searchMode && route?.params?.openFilters),
  );
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const carouselRef = useRef(null);
  const [slideIndex, setSlideIndex] = useState(0);
  const [carouselWidth, setCarouselWidth] = useState(0);
  const [progressAnim] = useState(() => new Animated.Value(0));
  const isAutoScrollingRef = useRef(false);
  const slideIndexRef = useRef(0);
  const searchInputRef = useRef(null);
  const bannerHeightRef = useRef(null);
  const listOffsetRef = useRef(0);
  const [searchPinned, setSearchPinned] = useState(false);
  const updatePinnedSearch = useCallback((offset) => {
    listOffsetRef.current = offset;
    const height = bannerHeightRef.current;
    setSearchPinned(height !== null && offset >= height);
  }, []);
  useEffect(() => {
    slideIndexRef.current = slideIndex;
  }, [slideIndex]);

  useEffect(() => {
    if (searchMode && route?.params?.autoFocus) {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [searchMode, route?.params?.autoFocus, route?.params?.searchKey]);

  const loadHomeBanners = useCallback(async (signal) => {
    const request = ++bannerRequest.current;
    try {
      const data = await apiRequest(BANNERS_API, "get", undefined, true, {
        signal,
      });
      if (signal?.aborted || request !== bannerRequest.current) return;
      if (!Array.isArray(data?.banners))
        throw new Error("Unable to read home banners.");
      setBanners(
        [...data.banners].sort(
          (a, b) => Number(a.priority ?? 0) - Number(b.priority ?? 0),
        ),
      );
      setBannerError("");
      setSlideIndex(0);
      slideIndexRef.current = 0;
      carouselRef.current?.scrollTo({ x: 0, animated: false });
    } catch (error) {
      if (!signal?.aborted && request === bannerRequest.current)
        setBannerError(apiError(error));
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      // Re-fetch when the shared refresh version changes while Home is focused.
      void refreshVersion;
      if (searchMode) return;
      const controller = new AbortController();
      const timer = setTimeout(() => {
        void loadHomeBanners(controller.signal);
      }, 0);
      return () => {
        clearTimeout(timer);
        controller.abort();
      };
    }, [searchMode, refreshVersion, loadHomeBanners]),
  );

  const loadProjects = useCallback(
    async (
      searchText = "",
      category = "All",
      isRefresh = false,
      page = 1,
      silently = false,
    ) => {
      const requestId = ++requestRef.current;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const isLoadingMore = page > 1;
      loadingMoreRef.current = isLoadingMore;
      setLoadingMore(isLoadingMore);
      if (page === 1 && !isRefresh && !silently) setProjects([]);
      if (isRefresh) setRefreshing(true);
      else if (!silently && !isLoadingMore) setLoading(true);
      setError("");
      try {
        const userData = await StorageUtils.getItem("userData");
        const accessToken =
          userData?.token ||
          userData?.accessToken ||
          userData?.data?.token ||
          userData?.data?.accessToken;
        if (!accessToken) {
          throw new Error("Your session has expired. Please sign in again.");
        }
        if (controller.signal.aborted) return;
        const params = { page, limit: searchMode ? PAGE_SIZE : 10 };
        const sortBy = {
          newest: "-createdAt",
          oldest: "createdAt",
          "price-low": "price",
          "price-high": "-price",
        };
        if (workingArea) params.workingArea = workingArea;
        params.sort = searchMode ? sortBy[sortOption] : "-createdAt";
        if (searchMode && searchText.trim()) params.search = searchText.trim();
        if (searchMode && category !== "All")
          params.category = category.toLowerCase();
        if (searchMode && statusFilter !== "all" && statusFilter !== "current")
          params.status = statusFilter;

        const currentOnly = searchMode && statusFilter === "current";
        const cacheParams = currentOnly
          ? { ...params, page: 1, limit: 100, status: "current" }
          : params;
        const cachedData = await projectRequestCache.load(
          accessToken,
          `${PROJECTS_API}:${JSON.stringify(cacheParams)}`,
          async () => {
            if (currentOnly) {
              return loadCurrentProjects(async (pageParams) => {
                const response = await axios.get(PROJECTS_API, {
                  params: pageParams,
                  timeout: 30000,
                  headers: { Authorization: `Bearer ${accessToken}` },
                });
                return response.data;
              }, params);
            }
            const response = await axios.get(PROJECTS_API, {
              params,
              timeout: 30000,
              headers: { Authorization: `Bearer ${accessToken}` },
            });
            if (!response.data?.success)
              throw new Error("Unable to load projects.");
            return response.data;
          },
          { force: isRefresh },
        );
        const responseData = currentOnly
          ? paginateProjects(cachedData, page, params.limit)
          : cachedData;
        const response = { data: responseData };
        isDebug && console.log("--------", response.data);
        isDebug && console.log("-------- listinggggg", response.data);
        if (!response.data?.success)
          throw new Error("Unable to load projects.");
        if (requestId !== requestRef.current || controller.signal.aborted)
          return;
        const items = Array.isArray(response.data.projects)
          ? response.data.projects
          : [];
        setProjects((previous) =>
          page === 1
            ? items
            : [
                ...previous,
                ...items.filter(
                  (item) =>
                    !previous.some((existing) => existing._id === item._id),
                ),
              ],
        );
        setPagination(response.data.pagination ?? null);
      } catch (error) {
        if (requestId !== requestRef.current || controller.signal.aborted)
          return;
        isDebug &&
          console.log(
            "Failed to load projects:",
            error?.response?.status || error?.message,
          );
        if (page === 1 && !isRefresh && !silently) setProjects([]);
        setError(
          error?.response?.data?.message ||
            error?.message ||
            "Could not load projects. Check your connection and try again.",
        );
      } finally {
        if (requestId === requestRef.current && !controller.signal.aborted) {
          loadingMoreRef.current = false;
          setLoadingMore(false);
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [searchMode, sortOption, statusFilter, workingArea],
  );

  useEffect(() => {
    const timer = setTimeout(
      () => loadProjects(query, activeCategory, false, 1, refreshVersion > 0),
      query ? 350 : 0,
    );
    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
      requestRef.current += 1;
    };
  }, [activeCategory, loadProjects, query, refreshVersion]);

  const loadMoreProjects = useCallback(() => {
    if (
      !searchMode ||
      loadingMoreRef.current ||
      !pagination ||
      pagination.page >= pagination.pages
    ) {
      return;
    }

    loadProjects(query, activeCategory, false, pagination.page + 1);
  }, [activeCategory, loadProjects, pagination, query, searchMode]);

  const startProgressAnimation = useCallback(() => {
    progressAnim.setValue(0);
    const anim = Animated.timing(progressAnim, {
      toValue: 1,
      duration: BANNER_AUTO_SLIDE_DURATION,
      easing: Easing.linear,
      useNativeDriver: false,
    });

    anim.start(({ finished }) => {
      if (finished) {
        if (carouselWidth <= 0 || banners.length <= 1) return;
        const next = (slideIndexRef.current + 1) % banners.length;
        isAutoScrollingRef.current = true;
        carouselRef.current?.scrollTo({
          x: next * carouselWidth,
          animated: true,
        });
        setSlideIndex(next);
      }
    });

    return anim;
  }, [carouselWidth, progressAnim, banners.length]);

  // Auto-slide banner carousel with animated progress bar
  useEffect(() => {
    if (carouselWidth <= 0 || banners.length <= 1) return;
    const anim = startProgressAnimation();
    return () => {
      anim.stop();
    };
  }, [slideIndex, carouselWidth, startProgressAnimation, banners.length]);

  const onBannerScrollBeginDrag = useCallback(() => {
    isAutoScrollingRef.current = false;
    progressAnim.stopAnimation();
  }, [progressAnim]);

  const onBannerMomentumScrollEnd = useCallback(
    (event) => {
      if (isAutoScrollingRef.current) {
        isAutoScrollingRef.current = false;
        return;
      }
      if (carouselWidth <= 0) return;
      const newIndex = Math.round(
        event.nativeEvent.contentOffset.x / carouselWidth,
      );
      if (newIndex >= 0 && newIndex < banners.length) {
        if (newIndex === slideIndex) {
          startProgressAnimation();
        } else {
          setSlideIndex(newIndex);
        }
      }
    },
    [carouselWidth, slideIndex, startProgressAnimation, banners.length],
  );

  const categories = useMemo(
    () => ["All", "Residential", "Commercial", "Plot"],
    [],
  );

  const selectCategory = (category) => {
    setActiveCategory(category);
  };

  const sortedProjects = projects;

  const listData = useMemo(
    () => [
      { _listType: searchMode ? "categories" : "search", _listKey: "controls" },
      { _listType: "heading", _listKey: "heading" },
      ...(sortedProjects.length > 0
        ? sortedProjects
        : !loading && !refreshing
          ? [{ _listType: "empty", _listKey: "empty" }]
          : []),
    ],
    [sortedProjects, searchMode, loading, refreshing],
  );

  const renderCategoryChips = () => (
    <ScrollView
      horizontal
      nestedScrollEnabled
      directionalLockEnabled
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      style={styles.categoryScroll}
      contentContainerStyle={styles.categoryList}
    >
      {categories.map((category) => (
        <Pressable
          key={category}
          onPress={() => selectCategory(category)}
          style={[
            styles.categoryChip,
            activeCategory === category && styles.categoryChipActive,
          ]}
        >
          <Text
            style={[
              styles.categoryChipText,
              activeCategory === category && styles.categoryChipTextActive,
            ]}
          >
            {category === "All"
              ? `${category} (${pagination?.total ?? projects.length})`
              : category}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );

  const renderProject = ({ item }) => {
    const imageUrl = firstImage(item);
    const location =
      item.address || item.location?.name || "Location details coming soon";
    const price = formatPropertyPrice(item);
    // console.log("PROJECT:", item.name);
    // console.log("PLOT DETAILS:", item.plotDetails);
    // console.log("CONFIGURATIONS:", item.configurations);
    // console.log(
    //   "RAW PRICE:",
    //   item.plotDetails?.price || item.configurations?.[0]?.price
    // );
    return (
      <Pressable
        style={styles.projectCard}
        android_ripple={{ color: "#999898ff" }}
        onPress={() =>
          navigation.navigate("PropertyDetailScreen", { project: item })
        }
      >
        <View style={styles.imageWrap}>
          <Image
            source={imageSource(imageUrl)}
            style={styles.projectImage}
            defaultSource={require("../assets/defaultnoimg.png")}
          />
          <View
            style={[
              styles.statusPill,
              {
                backgroundColor: statusChipColors(item.status).backgroundColor,
              },
            ]}
          >
            {/* <View
              style={[
                styles.statusDot,
                item.status === "ready-possession" && styles.readyDot,
              ]}
            /> */}
            <Text
              style={[
                styles.statusText,
                { color: statusChipColors(item.status).color },
              ]}
            >
              {statusLabel(item.status)}
            </Text>
          </View>
        </View>
        <View style={styles.projectInfo}>
          <View style={styles.nameRow}>
            <Text numberOfLines={1} style={styles.projectName}>
              {item.name || "Untitled project"}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <MapPin size={15} color="#676767" />
            <Text numberOfLines={1} style={styles.detailText}>
              {location}
            </Text>
          </View>
          <View
            style={[
              styles.categoryPill,
              {
                backgroundColor: categoryChipColors(
                  item.category || item.projectType,
                ).backgroundColor,
              },
            ]}
          >
            <Text
              style={[
                styles.categoryText,
                {
                  color: categoryChipColors(item.category || item.projectType)
                    .color,
                },
              ]}
            >
              {item.projectType || item.category || "Project"}
            </Text>
          </View>
          <View style={styles.priceRow}>
            <Text style={styles.priceText}>
              {price || "Price on Application"}
            </Text>
            <View style={{ flex: 1 }} />
            <FavoriteHeartButton project={item} />
          </View>
        </View>
        <View style={styles.arrowButton}>
          <ArrowUpRight size={19} color="#C96A10" />
        </View>
        <FavoriteHeartOverlay project={item} />
      </Pressable>
    );
  };

  const renderSearchRow = () => (
    <View style={[styles.searchRow, searchMode && styles.searchHeaderRow]}>
      {searchMode && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <ArrowLeft size={22} color="#111111" />
        </Pressable>
      )}
      {searchMode ? (
        <Pressable
          style={styles.searchBox}
          onPress={() => searchInputRef.current?.focus()}
        >
          <Search size={18} color="#191919" />
          <TextInput
            ref={searchInputRef}
            autoFocus={Boolean(route?.params?.autoFocus)}
            accessibilityLabel="Search projects and locations"
            value={query}
            onChangeText={setQuery}
            placeholder="Search projects, locations..."
            placeholderTextColor="#8A8A8A"
            // placeholderStyle={{fontSize:20}}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {query ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={8}
              onPress={() => setQuery("")}
            >
              <X size={19} color="#555" />
            </Pressable>
          ) : null}
        </Pressable>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search all properties"
          style={[styles.searchBox, { minHeight: 46 }]}
          onPress={() =>
            navigation.navigate("SearchScreen", {
              query: "",
              searchKey: Date.now(),
              autoFocus: true,
            })
          }
        >
          <Search size={21} color="#191919" />
          <Text style={[styles.searchInput, { color: "#8A8A8A" }]}>
            Search projects, locations...
          </Text>
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Filter properties"
        onPress={() =>
          searchMode
            ? setShowFilters(true)
            : navigation.navigate("SearchScreen", {
                query: "",
                searchKey: Date.now(),
                openFilters: true,
              })
        }
        style={[
          styles.filterButton,
          (sortOption !== "newest" ||
            statusFilter !== "all" ||
            activeCategory !== "All") &&
            styles.filterButtonSelected,
        ]}
      >
        <SlidersHorizontal size={22} color="#141414" />
      </Pressable>
    </View>
  );

  const renderListItem = ({ item }) => {
    if (item._listType === "search")
      return (
        <View
          style={[
            styles.stickySearchRow,
            searchPinned && styles.hiddenSearchRow,
          ]}
          pointerEvents={searchPinned ? "none" : "auto"}
          accessibilityElementsHidden={searchPinned}
          importantForAccessibility={
            searchPinned ? "no-hide-descendants" : "auto"
          }
        >
          {renderSearchRow()}
        </View>
      );
    if (item._listType === "categories")
      return (
        <View style={styles.stickyCategoryRow}>{renderCategoryChips()}</View>
      );
    if (item._listType === "heading")
      return (
        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>
            {searchMode
              ? `Properties (${pagination?.total ?? 0})`
              : "Recent Projects"}
          </Text>
          {!searchMode && (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                navigation.navigate("SearchScreen", {
                  query: "",
                  searchKey: Date.now(),
                })
              }
            >
              <Text style={styles.viewAll}>View all</Text>
            </Pressable>
          )}
        </View>
      );
    if (item._listType === "empty")
      return !loading && !refreshing ? (
        <View style={styles.emptyState}>
          {error ? (
            <WifiOff size={28} color="#777" />
          ) : (
            <Search size={28} color="#777" />
          )}
          <Text style={styles.emptyTitle}>
            {error ? "Projects unavailable" : "No projects found"}
          </Text>
          <Text style={styles.emptyText}>
            {error || "Try changing your search or filters."}
          </Text>
          <Pressable
            onPress={() => loadProjects(query, activeCategory)}
            style={styles.retryButton}
          >
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : null;
    return renderProject({ item });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      {searchMode ? (
        renderSearchRow()
      ) : (
        <View style={styles.header}>
          <View
            style={{
              justifyContent: "center",
              alignItems: "center",
              padding: 0,
            }}
          >
            <Image
              source={require("../../assets/splash-icon.png")}
              style={{ width: 110, height: 40 }}
            />
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => navigation.navigate("NotificationScreen")}
              style={styles.iconButton}
              hitSlop={8}
            >
              <Bell size={21} color="#111111" />
              <NotificationBadge
                count={unreadCount}
                style={styles.notificationBadge}
              />
            </Pressable>
            <Pressable
              onPress={() => navigation.navigate("FavoritesScreen")}
              style={styles.iconButton}
              hitSlop={8}
            >
              <Heart size={21} color="#111111" />
            </Pressable>
          </View>
        </View>
      )}

      <View style={styles.listViewport}>
        <FlatList
          nestedScrollEnabled
          onScroll={
            searchMode
              ? undefined
              : (event) => updatePinnedSearch(event.nativeEvent.contentOffset.y)
          }
          scrollEventThrottle={16}
          data={listData}
          keyExtractor={(item, index) =>
            item._listKey || item._id || item.slug || String(index)
          }
          renderItem={renderListItem}
          onEndReached={searchMode ? loadMoreProjects : undefined}
          onEndReachedThreshold={0.4}
          stickyHeaderIndices={searchMode ? [0] : undefined}
          keyboardShouldPersistTaps="handled"
          // style={{ gap: 16 }}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                void loadProjects(query, activeCategory, true);
                if (!searchMode) void loadHomeBanners();
              }}
              tintColor="#FA7200"
            />
          }
          ListHeaderComponent={
            searchMode ? null : (
              <View
                onLayout={(event) => {
                  bannerHeightRef.current = event.nativeEvent.layout.height;
                  updatePinnedSearch(listOffsetRef.current);
                }}
              >
                {bannerError ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      void loadHomeBanners();
                    }}
                    style={{ padding: 12 }}
                  >
                    <Text style={styles.emptyText}>
                      {bannerError} · Tap to retry banners
                    </Text>
                  </Pressable>
                ) : null}
                {banners.length > 0 && (
                  <View
                    style={styles.carouselWrap}
                    onLayout={(event) =>
                      setCarouselWidth(event.nativeEvent.layout.width)
                    }
                  >
                    <ScrollView
                      ref={carouselRef}
                      horizontal
                      pagingEnabled
                      showsHorizontalScrollIndicator={false}
                      style={styles.carousel}
                      onScrollBeginDrag={onBannerScrollBeginDrag}
                      onMomentumScrollEnd={onBannerMomentumScrollEnd}
                    >
                      {banners.map((banner, index) => (
                        <Pressable
                          key={banner._id || `banner-${index}`}
                          accessibilityRole="button"
                          accessibilityLabel={`View ${banner.project?.name || banner.title}`}
                          onPress={() =>
                            navigation.navigate("PropertyDetailScreen", {
                              project: banner.project,
                            })
                          }
                          style={[
                            styles.slide,
                            carouselWidth > 0 && { width: carouselWidth },
                          ]}
                        >
                          <Image
                            source={imageSource(banner.imageUrl)}
                            defaultSource={FALLBACK_IMAGE}
                            style={styles.banner}
                            resizeMode="stretch"
                          />
                        </Pressable>
                      ))}
                    </ScrollView>
                    {banners.length > 1 && (
                      <View style={styles.dots}>
                        {banners.map((_, index) => {
                          const isActive = index === slideIndex;
                          return (
                            <Pressable
                              key={`banner-dot-${index}`}
                              onPress={() => {
                                if (index !== slideIndex && carouselWidth > 0) {
                                  carouselRef.current?.scrollTo({
                                    x: index * carouselWidth,
                                    animated: true,
                                  });
                                  setSlideIndex(index);
                                }
                              }}
                              style={[
                                styles.dot,
                                isActive && styles.activeDotTrack,
                              ]}
                            >
                              {isActive && (
                                <Animated.View
                                  style={[
                                    styles.activeDotFill,
                                    {
                                      width: progressAnim.interpolate({
                                        inputRange: [0, 1],
                                        outputRange: [0, ACTIVE_DOT_WIDTH],
                                      }),
                                    },
                                  ]}
                                />
                              )}
                            </Pressable>
                          );
                        })}
                      </View>
                    )}
                  </View>
                )}
              </View>
            )
          }
          ListFooterComponent={
            loading && !loadingMore ? (
              <ActivityIndicator
                size="small"
                color={theme.colors.blackText}
                style={styles.loader}
              />
            ) : (
              <View style={styles.footerSpace}>
                {error && projects.length > 0 ? (
                  <Text style={styles.emptyText}>{error}</Text>
                ) : null}
                {searchMode && pagination?.page < pagination?.pages && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      error
                        ? "Retry loading more properties"
                        : "Load more properties"
                    }
                    disabled={loadingMore}
                    style={({ pressed }) => [
                      styles.loadMoreButton,
                      pressed && styles.loadMoreButtonPressed,
                    ]}
                    onPress={loadMoreProjects}
                  >
                    {loadingMore ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Plus size={20} color="#FFFFFF" strokeWidth={2.5} />
                    )}
                  </Pressable>
                )}
              </View>
            )
          }
        />
        {!searchMode && searchPinned && (
          <View style={styles.pinnedSearchRow}>{renderSearchRow()}</View>
        )}
      </View>
      {showFilters && (
        <ProjectFiltersModal
          visible={showFilters}
          onClose={() => setShowFilters(false)}
          category={activeCategory}
          status={statusFilter}
          sort={sortOption}
          onApply={(filters) => {
            setActiveCategory(filters.category);
            setStatusFilter(filters.status);
            setSortOption(filters.sort);
          }}
        />
      )}
    </SafeAreaView>
  );
};

export default HomeScreen;

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#FFFFFF" },
  listContent: { paddingHorizontal: 16, paddingBottom: 104 },
  header: {
    backgroundColor: "#FFFFFF",
    paddingVertical: 10,
    paddingLeft: 10,
    paddingRight: 16,
    // height: 70,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  logo: {
    color: "#0D0D0D",
    fontFamily: theme.fonts.extraBold,
    fontSize: 26,
    letterSpacing: 3,
  },
  logoGroup: {
    color: "#8B8B8B",
    fontFamily: theme.fonts.medium,
    fontSize: 13,
    letterSpacing: 5.5,
    marginLeft: 3,
    marginTop: 3,
  },
  headerActions: { flexDirection: "row", gap: 10 },
  iconButton: {
    alignItems: "center",
    backgroundColor: theme.colors.borderlightgraycolour,
    borderRadius: 10,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  notificationBadge: { right: -5, top: -5 },
  carouselWrap: { marginBottom: 10, width: "100%" },
  carousel: { width: "100%" },
  slide: { paddingRight: 5 },
  banner: {
    backgroundColor: "#EDEDED",
    borderRadius: 10,
    height: 138,
    width: "100%",
  },
  dots: {
    bottom: 10,
    flexDirection: "row",
    gap: 6,
    left: 18,
    position: "absolute",
  },
  dot: {
    backgroundColor: theme.colors.grayiconcolor,
    borderRadius: 3,
    height: 4,
    width: 10,
  },
  activeDotTrack: {
    backgroundColor: theme.colors.grayiconcolor,
    borderRadius: 3,
    height: 4,
    overflow: "hidden",
    width: ACTIVE_DOT_WIDTH,
  },
  activeDotFill: {
    backgroundColor: "#121212",
    borderRadius: 3,
    height: "100%",
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 10,
  },
  searchHeaderRow: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 2,
  },
  backButton: {
    alignItems: "center",
    justifyContent: "center",
    width: 44,
    height: 46,
    backgroundColor: theme.colors.borderlightgraycolour,
    borderRadius: 10,
  },
  listViewport: { flex: 1 },
  // A sibling of the list has a real, fixed touch area at its visible position.
  pinnedSearchRow: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    backgroundColor: "#FFFFFF",
    zIndex: 20,
    elevation: 1,
  },
  hiddenSearchRow: { opacity: 0 },
  stickySearchRow: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: -16,
    paddingHorizontal: 16,
    // elevation: 4,
    zIndex: 20,
  },
  searchBox: {
    minHeight: 46,
    alignItems: "center",
    backgroundColor: theme.colors.borderlightgraycolour,
    borderRadius: 10,
    flex: 1,
    flexDirection: "row",
    // height: 46,
    // paddingVertical: 10,
    paddingHorizontal: 10,
    justifyContent: "center",
    // marginTop:5
  },
  searchInput: {
    color: theme.colors.blackText,
    flex: 1,
    fontFamily: theme.fonts.regular,
    fontSize: 15,
    // height: "100%",
    marginLeft: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  filterButton: {
    alignItems: "center",
    backgroundColor: theme.colors.borderlightgraycolour,
    borderRadius: 10,
    // height: 36,
    padding: 12,
    justifyContent: "center",
    // width: 56,
  },
  filterButtonActive: { backgroundColor: theme.colors.borderlightgraycolour },
  filterButtonSelected: {
    backgroundColor: theme.colors.borderlightgraycolour,
    borderColor: theme.colors.borderlightgraycolour,
    borderWidth: 1,
  },
  filterOverlay: {
    backgroundColor: "rgba(0,0,0,0.42)",
    flex: 1,
    justifyContent: "flex-end",
  },
  filterSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 28,
    paddingHorizontal: 18,
    paddingTop: 18,
  },
  filterHeader: {
    alignItems: "center",
    borderBottomColor: "#EEEEEE",
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingBottom: 14,
  },
  filterTitle: { color: "#191919", fontFamily: theme.fonts.bold, fontSize: 17 },
  filterSectionTitle: {
    color: "#777777",
    fontFamily: theme.fonts.semiBold,
    fontSize: 12,
    marginTop: 18,
    textTransform: "uppercase",
  },
  sortRow: {
    alignItems: "center",
    borderBottomColor: "#F0F0F0",
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 54,
  },
  sortLabel: { color: "#555555", fontFamily: theme.fonts.medium, fontSize: 14 },
  sortLabelActive: { color: "#191919", fontFamily: theme.fonts.bold },
  categoryList: { gap: 9, paddingBottom: 10 },
  categoryScroll: { flexGrow: 0 },
  stickyCategoryRow: {
    backgroundColor: "#FFFFFF",
    borderBottomColor: "#EEEEEE",
    borderBottomWidth: 1,
    marginHorizontal: -16,
    paddingBottom: 2,
    paddingHorizontal: 16,
    paddingTop: 8,
    elevation: 4,
    zIndex: 20,
  },
  categoryChip: {
    backgroundColor: "#F6F6F6",
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  categoryChipActive: { backgroundColor: "#121212" },
  categoryChipText: {
    color: "#242424",
    fontFamily: theme.fonts.medium,
    fontSize: 13,
  },
  categoryChipTextActive: { color: theme.colors.purewhiteBackground },
  sectionHeading: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
    marginTop: 8,
  },
  sectionTitle: {
    color: theme.colors.blackText,
    fontFamily: theme.fonts.semiBold,
    fontSize: 18,
  },
  projectCount: {
    color: "#7B7B7B",
    fontFamily: theme.fonts.regular,
    fontSize: 18,
  },
  viewAll: {
    color: theme.colors.graysubtext,
    fontFamily: theme.fonts.semiBold,
    fontSize: 14,
  },
  projectCard: {
    backgroundColor: theme.colors.whiteBackground,
    borderColor: "#F0F0F0",
    borderRadius: 10,
    borderWidth: 1,
    elevation: 0.7,
    flexDirection: "row",
    marginBottom: 10,
    // minHeight: 168,
    overflow: "hidden",
    padding: 6,
    gap: 10,
    flex: 1,
  },
  imageWrap: { borderRadius: 8, overflow: "hidden", width: "40%" },
  projectImage: { height: "100%", width: "100%", resizeMode: "stretch" },
  statusPill: {
    alignItems: "center",
    backgroundColor: theme.colors.bordergray,
    borderRadius: 6,
    flexDirection: "row",
    // left: 8,
    maxWidth: 120,
    paddingHorizontal: 6,
    paddingVertical: 2,
    position: "absolute",
    top: 5,
    right: 5,
  },
  statusDot: {
    // backgroundColor: "#FA7200",
    borderRadius: 5,
    height: 8,
    // marginRight: 6,
    width: 8,
  },
  readyDot: { backgroundColor: theme.colors.subTextsmall },
  statusText: {
    // color: theme.colors.purewhiteBackground,
    fontFamily: theme.fonts.medium,
    fontSize: 10,
  },
  projectInfo: {
    width: "57%",
    gap: 8,
    // flex:1,
    // width:80 ,
    // justifyContent: "center",
    // paddingHorizontal: ,
    // paddingRight: 2,
  },
  nameRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: 6,
    justifyContent: "space-between",
    backgroundColor: "",
    width: "100%",
  },
  projectName: {
    color: theme.colors.blackText,
    flex: 1,
    fontFamily: theme.fonts.semiBold,
    fontSize: 16,
    // lineHeight: 23,
  },
  detailRow: {
    // alignItems: "center",
    flexDirection: "row",
    gap: 6,
    // marginTop: 8,
  },
  detailText: {
    color: theme.colors.graysubtext,
    flex: 1,
    fontFamily: theme.fonts.regular,
    fontSize: 12,
    // lineHeight: 17,
  },
  categoryPill: {
    alignSelf: "flex-start",
    backgroundColor: "#FFF1E2",
    borderRadius: 4,
    // marginTop: 8,
    paddingHorizontal: 5,
    paddingVertical: 3,
  },
  categoryText: {
    color: "#A4530B",
    fontFamily: theme.fonts.medium,
    fontSize: 11,
    textTransform: "capitalize",
  },
  priceRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 2,
    // alignItems:"center"

    // marginTop: 11,
    // backgroundColor:"red"
  },
  priceText: {
    color: theme.colors.blackText,
    fontFamily: theme.fonts.medium,
    fontSize: 15,
  },
  onwardsText: {
    color: theme.colors.subText,
    fontFamily: theme.fonts.regular,
    fontSize: 12,
    textAlign: "center",
  },
  arrowButton: {
    alignItems: "center",
    alignSelf: "flex-end",
    backgroundColor: "#FFF0DE",
    borderRadius: 19,
    height: 38,
    justifyContent: "center",
    marginBottom: 5,
    width: 38,
  },
  loader: { marginTop: 32 },
  footerSpace: { paddingBottom: 12 },
  emptyState: { alignItems: "center", paddingHorizontal: 30, paddingTop: 38 },
  emptyTitle: {
    color: "#202020",
    fontFamily: theme.fonts.bold,
    fontSize: 17,
    marginTop: 11,
  },
  emptyText: {
    color: "#777777",
    fontFamily: theme.fonts.regular,
    fontSize: 13,
    marginTop: 5,
    textAlign: "center",
  },
  retryButton: {
    // backgroundColor: "#171717",
    borderRadius: 18,
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  retryText: {
    color: theme.colors.graysubtext,
    fontFamily: theme.fonts.semiBold,
    fontSize: 13,
  },
  loadMoreButton: {
    alignItems: "center",
    alignSelf: "center",
    backgroundColor: theme.colors.blackText,
    borderRadius: 22,
    height: 44,
    justifyContent: "center",
    marginTop: 16,
    width: 44,
  },
  loadMoreButtonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.96 }],
  },
});
