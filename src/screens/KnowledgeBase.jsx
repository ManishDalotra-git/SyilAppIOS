
import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  TextInput,
  Image,
  Pressable,
  StatusBar,
  Platform,
  ImageBackground,
} from 'react-native';

import articlesData from '../../assets/articles.json';
import { useRoute } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import Footer from './components/Footer';

if (Text.defaultProps == null) {
  Text.defaultProps = {};
}
Text.defaultProps.allowFontScaling = false;

if (TextInput.defaultProps == null) {
  TextInput.defaultProps = {};
}
TextInput.defaultProps.allowFontScaling = false;


// ========================================
// DATE HELPER
// ========================================

const getArticleDate = item => {
  const rawDate = item['Last modified date'];

  if (
    rawDate === null ||
    rawDate === undefined ||
    rawDate === ''
  ) {
    return null;
  }

  let date;

  // Support epoch milliseconds, epoch seconds and date strings
  if (typeof rawDate === 'number' || !isNaN(Number(rawDate))) {
    const numericDate = Number(rawDate);

    date = new Date(
      numericDate < 1000000000000
        ? numericDate * 1000
        : numericDate
    );
  } else {
    date = new Date(rawDate);
  }

  return isNaN(date.getTime()) ? null : date;
};


// ========================================
// NATURAL ALPHABETICAL SORT
// ========================================

const naturalTitleCompare = (a, b) => {
  const titleA = String(a['Article title'] || '').trim();
  const titleB = String(b['Article title'] || '').trim();

  return titleA.localeCompare(titleB, undefined, {
    numeric: true,
    sensitivity: 'base',
  });
};


// ========================================
// KNOWLEDGE BASE COMPONENT
// ========================================

const KnowledgeBase = ({ navigation }) => {
  StatusBar.setTranslucent(true);
  StatusBar.setBackgroundColor('transparent');
  StatusBar.setBarStyle('dark-content');

  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [appSupportTeamMember, setAppSupportTeamMember] = useState(false);

  const [activeTab, setActiveTab] = useState('all');

  // Filter states
  const [selectedMonth, setSelectedMonth] = useState('all');
  const [dateSort, setDateSort] = useState('all');
  const [alphabetSort, setAlphabetSort] = useState('all');
  const [activeFilterModal, setActiveFilterModal] = useState(null);

  const route = useRoute();
  const currentRoute = route.name;


  // ========================================
  // LOAD USER DETAILS
  // ========================================

  useFocusEffect(
    useCallback(() => {
      const loadUserName = async () => {
        try {
          const userFirstName = await AsyncStorage.getItem('userFirstName');
          const userLastName = await AsyncStorage.getItem('userLastName');

          setFirstName(userFirstName || '');
          setLastName(userLastName || '');

          const supportMember = await AsyncStorage.getItem(
            'app_support_team_member'
          );

          setAppSupportTeamMember(supportMember === 'Yes');
        } catch (error) {
          console.log('User details loading error:', error);
        }
      };

      loadUserName();
    }, [])
  );


  // ========================================
  // FETCH ARTICLES
  // ========================================

  useEffect(() => {
    const fetchArticles = async () => {
      try {
        const response = await fetch(
          'https://syilfordealeriosapp.onrender.com/articles'
        );

        if (!response.ok) {
          throw new Error('Failed to fetch articles');
        }

        const data = await response.json();

        const cleanData = data
          .filter(
            item =>
              item['Article title'] &&
              item['Article body']
          )
          .map(item => ({
            ...item,
            newArticle:
              String(item.newArticle).toLowerCase() === 'true',
          }));

        setArticles(cleanData);
      } catch (err) {
        console.log('Fetch error:', err);

        // Offline fallback
        const cleanData = articlesData
          .filter(
            item =>
              item['Article title'] &&
              item['Article body']
          )
          .map(item => ({
            ...item,
            newArticle:
              String(item.newArticle).toLowerCase() === 'true',
          }));

        setArticles(cleanData);
      } finally {
        setLoading(false);
      }
    };

    fetchArticles();
  }, []);


  // ========================================
  // OPEN NEW ARTICLES TAB FROM ROUTE
  // ========================================

  useEffect(() => {
    if (route.params?.tab === 'new') {
      setActiveTab('new');
    }
  }, [route.params]);


  // ========================================
  // CATEGORIES
  // ========================================

  const categories = useMemo(() => {
    const unique = [...new Set(articles.map(a => a.Category))];

    return unique
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
  }, [articles]);


  // ========================================
  // CHECK NEW ARTICLES
  // ========================================

  const hasNewArticles = useMemo(() => {
    return articles.some(item => item.newArticle === true);
  }, [articles]);


  // ========================================
  // MONTH OPTIONS
  // ========================================

  const monthOptions = useMemo(() => {
    const uniqueMonths = new Map();

    articles.forEach(item => {
      const date = getArticleDate(item);

      if (!date) return;

      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');

      const value = `${year}-${month}`;

      if (!uniqueMonths.has(value)) {
        uniqueMonths.set(value, {
          label: date.toLocaleString('en-US', {
            month: 'long',
            year: 'numeric',
          }),
          value,
          timestamp: new Date(
            year,
            date.getMonth(),
            1
          ).getTime(),
        });
      }
    });

    return Array.from(uniqueMonths.values()).sort(
      (a, b) => b.timestamp - a.timestamp
    );
  }, [articles]);


  // ========================================
  // FILTERED ARTICLES + SORTING
  // ========================================

  const filteredArticles = useMemo(() => {
    let filtered = articles.filter(item => {
      const title = String(item['Article title'] || '');

      const matchSearch = title
        .toLowerCase()
        .includes(search.trim().toLowerCase());

      const matchCategory = selectedCategory
        ? item.Category === selectedCategory
        : true;

      const matchTab =
        activeTab === 'new'
          ? item.newArticle === true
          : true;

      let matchMonth = true;

      if (selectedMonth !== 'all') {
        const date = getArticleDate(item);

        if (date) {
          const year = date.getFullYear();
          const month = String(date.getMonth() + 1).padStart(2, '0');

          matchMonth = `${year}-${month}` === selectedMonth;
        } else {
          matchMonth = false;
        }
      }

      return (
        matchSearch &&
        matchCategory &&
        matchTab &&
        matchMonth
      );
    });


    // Alphabetical sorting has priority
    if (alphabetSort === 'az') {
      filtered.sort((a, b) =>
        naturalTitleCompare(a, b)
      );

    } else if (alphabetSort === 'za') {
      filtered.sort((a, b) =>
        naturalTitleCompare(b, a)
      );

    } else if (dateSort === 'newest') {
      filtered.sort((a, b) => {
        const dateA = getArticleDate(a)?.getTime() ?? 0;
        const dateB = getArticleDate(b)?.getTime() ?? 0;

        return dateB - dateA;
      });

    } else if (dateSort === 'oldest') {
      filtered.sort((a, b) => {
        const dateA = getArticleDate(a)?.getTime() ?? 0;
        const dateB = getArticleDate(b)?.getTime() ?? 0;

        return dateA - dateB;
      });
    }

    return filtered;
  }, [
    articles,
    search,
    selectedCategory,
    activeTab,
    selectedMonth,
    dateSort,
    alphabetSort,
  ]);


  // ========================================
  // FILTER MODAL FUNCTIONS
  // ========================================

  const openFilterModal = type => {
    setActiveFilterModal(type);
  };


  const handleFilterSelection = value => {
    if (activeFilterModal === 'date') {
      setSelectedMonth(value);

    } else if (activeFilterModal === 'dateSort') {
      setDateSort(value);

    } else if (activeFilterModal === 'alphabet') {
      setAlphabetSort(value);
    }

    setActiveFilterModal(null);
  };


  const getFilterDisplayValue = type => {
    if (type === 'date') {
      return selectedMonth === 'all'
        ? 'All'
        : monthOptions.find(
            item => item.value === selectedMonth
          )?.label || 'All';
    }

    if (type === 'dateSort') {
      return {
        all: 'All',
        newest: 'Newest First',
        oldest: 'Oldest First',
      }[dateSort];
    }

    if (type === 'alphabet') {
      return {
        all: 'All',
        az: 'A-Z',
        za: 'Z-A',
      }[alphabetSort];
    }

    return 'All';
  };


  // ========================================
  // CLEAR FILTERS
  // ========================================

  const clearFilters = () => {
    setSearch('');
    setSelectedCategory(null);
    setActiveTab('all');
    setSelectedMonth('all');
    setDateSort('all');
    setAlphabetSort('all');
    setActiveFilterModal(null);
  };


  // ========================================
  // FILTER MODAL OPTIONS
  // ========================================

  const getModalOptions = () => {
    if (activeFilterModal === 'date') {
      return [
        { label: 'All', value: 'all' },
        ...monthOptions,
      ];
    }

    if (activeFilterModal === 'dateSort') {
      return [
        { label: 'All', value: 'all' },
        { label: 'Newest First', value: 'newest' },
        { label: 'Oldest First', value: 'oldest' },
      ];
    }

    if (activeFilterModal === 'alphabet') {
      return [
        { label: 'All', value: 'all' },
        { label: 'A-Z', value: 'az' },
        { label: 'Z-A', value: 'za' },
      ];
    }

    return [];
  };


  // ========================================
  // ARTICLE ITEM
  // ========================================

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.articleCard}
      onPress={() =>
        navigation.navigate('KnowledgeDetail', {
          article: item,
        })
      }
    >
      <Image
        source={require('../../images/catg_list_icon.png')}
        style={styles.articleIcon}
      />

      <View style={{ flex: 1 }}>
        <Text
          allowFontScaling={false}
          style={styles.articleTitle}
        >
          {item['Article title']}
        </Text>

        <Text
          allowFontScaling={false}
          style={styles.articleSub}
        >
          {item.Subcategory?.trim()
            ? item.Subcategory
            : item.Category}
        </Text>
      </View>

      <Image
        source={require('../../images/left_arrow.png')}
        style={styles.Leftarrow}
      />
    </TouchableOpacity>
  );


  // ========================================
  // LOADING
  // ========================================

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" />

        <Text allowFontScaling={false}>
          Loading...
        </Text>
      </View>
    );
  }


  // ========================================
  // USER INITIALS
  // ========================================

  const getInitials = (firstName = '', lastName = '') => {
    const f = firstName?.charAt(0)?.toUpperCase() || '';
    const l = lastName?.charAt(0)?.toUpperCase() || '';

    return `${f}${l}`;
  };


  // ========================================
  // MAIN UI
  // ========================================

  return (
    <ImageBackground
      style={styles.background}
      resizeMode="cover"
    >
      <View style={styles.container}>
        <View style={styles.containerInner}>

          {/* HEADER */}

          <View style={styles.flexClass}>
            <Pressable
              onPress={() => navigation.navigate('Profile')}
            >
              <View style={styles.initialsAvatar}>
                <Text
                  allowFontScaling={false}
                  style={styles.initialsText}
                >
                  {getInitials(firstName, lastName)}
                </Text>
              </View>
            </Pressable>

            <Image
              source={require('../../images/syil_logo_black.png')}
              style={styles.logoSyil}
            />

            <Pressable
              onPress={() => navigation.navigate('Ticket')}
            >
              <Image
                source={require('../../images/ticket.png')}
                style={styles.ticketIcon}
              />
            </Pressable>
          </View>


          {/* SEARCH */}

          <View style={styles.searchBox}>
            <Image
              source={require('../../images/search_icon.png')}
              style={styles.searchIcon}
            />

            <TextInput
              allowFontScaling={false}
              placeholder="Search Knowledge Base"
              value={search}
              onChangeText={setSearch}
              style={styles.searchInput}
              placeholderTextColor="#999"
            />
          </View>


          {/* CATEGORY LIST */}

          <View style={styles.categoryList}>
            <FlatList
              data={categories}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item, index) => index.toString()}
              contentContainerStyle={styles.categoryRow}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.categoryCardBase,
                    selectedCategory === item &&
                      styles.activeCategory,
                  ]}
                  onPress={() =>
                    setSelectedCategory(
                      selectedCategory === item ? null : item
                    )
                  }
                >
                  <Image
                    source={require('../../images/catg_icon.png')}
                    style={styles.categoryIcon}
                  />

                  <Text
                    allowFontScaling={false}
                    style={styles.categoryText}
                    numberOfLines={2}
                  >
                    {item}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </View>


          {/* THREE FILTERS */}

          <View style={styles.filterRow}>

            {/* DATE RANGE */}

            <TouchableOpacity
              activeOpacity={0.75}
              style={styles.filterBox}
              onPress={() => openFilterModal('date')}
            >
              <Text style={styles.filterLabel}>
                Date Range
              </Text>

              <View style={styles.filterValueRow}>
                <Text
                  style={styles.filterValue}
                  numberOfLines={1}
                >
                  {getFilterDisplayValue('date')}
                </Text>

                <Text style={styles.filterArrow}>
                  ⌄
                </Text>
              </View>
            </TouchableOpacity>


            {/* SORT BY DATE */}

            <TouchableOpacity
              activeOpacity={0.75}
              style={styles.filterBox}
              onPress={() => openFilterModal('dateSort')}
            >
              <Text style={styles.filterLabel}>
                Sort by Date
              </Text>

              <View style={styles.filterValueRow}>
                <Text
                  style={styles.filterValue}
                  numberOfLines={1}
                >
                  {getFilterDisplayValue('dateSort')}
                </Text>

                <Text style={styles.filterArrow}>
                  ⌄
                </Text>
              </View>
            </TouchableOpacity>


            {/* ALPHABETICAL */}

            <TouchableOpacity
              activeOpacity={0.75}
              style={styles.filterBox}
              onPress={() => openFilterModal('alphabet')}
            >
              <Text style={styles.filterLabel}>
                Sort
              </Text>

              <View style={styles.filterValueRow}>
                <Text
                  style={styles.filterValue}
                  numberOfLines={1}
                >
                  {getFilterDisplayValue('alphabet')}
                </Text>

                <Text style={styles.filterArrow}>
                  ⌄
                </Text>
              </View>
            </TouchableOpacity>

          </View>


          {/* CLEAR FILTER */}

          <View style={styles.clearFilterRow}>
            <TouchableOpacity
              onPress={clearFilters}
              activeOpacity={0.7}
            >
              <Text style={styles.clearFilterText}>
                Clear Filter
              </Text>
            </TouchableOpacity>
          </View>


          {/* ALL ARTICLES / NEW ARTICLES TABS */}

          {hasNewArticles && (
            <View style={styles.tabContainer}>

              <TouchableOpacity
                style={[
                  styles.tabButton,
                  activeTab === 'all' && styles.activeTab,
                ]}
                onPress={() => setActiveTab('all')}
              >
                <Text
                  allowFontScaling={false}
                  style={[
                    styles.tabText,
                    activeTab === 'all' &&
                      styles.activeTabText,
                  ]}
                >
                  All Articles
                </Text>
              </TouchableOpacity>


              <TouchableOpacity
                style={[
                  styles.tabButton,
                  activeTab === 'new' && styles.activeTab,
                ]}
                onPress={() => setActiveTab('new')}
              >
                <Text
                  allowFontScaling={false}
                  style={[
                    styles.tabText,
                    activeTab === 'new' &&
                      styles.activeTabText,
                  ]}
                >
                  New Articles
                </Text>
              </TouchableOpacity>

            </View>
          )}


          {/* SECTION TITLE */}

          <Text
            allowFontScaling={false}
            style={styles.popularTitle}
          >
            {activeTab === 'new'
              ? 'New Articles'
              : 'All Articles'}
          </Text>


          {/* ARTICLE LIST */}

          <View style={styles.articleListWrapper}>
            <FlatList
              data={filteredArticles}
              keyExtractor={(item, index) => index.toString()}
              renderItem={renderItem}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.articleListContent}
              ListEmptyComponent={
                <Text style={styles.noArticlesText}>
                  No articles found.
                </Text>
              }
              ListFooterComponent={
                <View style={{ height: 840 }} />
              }
            />
          </View>

        </View>
      </View>


      {/* FILTER MODAL */}

      {activeFilterModal !== null && (
        <View style={styles.filterModalOverlay}>

          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setActiveFilterModal(null)}
          />

          <View style={styles.filterModal}>

            <View style={styles.filterModalHeader}>
              <Text style={styles.filterModalTitle}>
                {activeFilterModal === 'date'
                  ? 'Date Range'
                  : activeFilterModal === 'dateSort'
                  ? 'Sort by Date'
                  : 'Sort'}
              </Text>

              <TouchableOpacity
                onPress={() => setActiveFilterModal(null)}
              >
                <Text style={styles.filterModalClose}>
                  ✕
                </Text>
              </TouchableOpacity>
            </View>


            <FlatList
              data={getModalOptions()}
              keyExtractor={item => item.value}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => {
                const isSelected =
                  activeFilterModal === 'date'
                    ? selectedMonth === item.value
                    : activeFilterModal === 'dateSort'
                    ? dateSort === item.value
                    : alphabetSort === item.value;

                return (
                  <TouchableOpacity
                    style={styles.filterOption}
                    onPress={() =>
                      handleFilterSelection(item.value)
                    }
                  >
                    <Text
                      style={[
                        styles.filterOptionText,
                        isSelected &&
                          styles.filterOptionSelected,
                      ]}
                    >
                      {item.label}
                    </Text>

                    {isSelected && (
                      <Text style={styles.filterCheck}>
                        ✓
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              }}
            />

          </View>
        </View>
      )}


      {/* FOOTER */}

      <Footer
        appSupportTeamMember={appSupportTeamMember}
        currentRoute={currentRoute}
      />

    </ImageBackground>
  );
};

export default KnowledgeBase;


// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({

  background: {
    flex: 1,
  },

  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? 60 : 60,
    backgroundColor: '#fff',
  },

  containerInner: {},

  flexClass: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  rightarrowIcon: {
    width: 11.86,
    height: 21.21,
  },

  logoSyil: {
    width: 87.6,
    height: 24,
  },

  ticketIcon: {
    width: 26.88,
    height: 21.88,
  },

  initialsAvatar: {
    width: 30,
    height: 30,
    backgroundColor: '#000',
    borderRadius: 100,
    justifyContent: 'center',
    alignItems: 'center',
  },

  initialsText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#FFEA00',
  },

  profileImage: {
    width: 30,
    height: 30,
  },


  // CATEGORY STYLES

  categoryRow: {
    marginTop: 15,
    height: 80,
  },

  activeCategory: {
    backgroundColor: '#FFEA00',
    padding: 10,
    borderRadius: 10,
    height: 80,
  },

  categoryCardBase: {
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    width: 70,
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#F5F5F7',
    backgroundColor: '#fff',
    height: 80,
  },

  categoryIcon: {
    width: 31,
    height: 31,
    marginBottom: 6,
  },

  categoryText: {
    fontSize: 10,
    textAlign: 'center',
  },


  // SEARCH STYLES

  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F7',
    marginTop: 15,
    borderRadius: 25,
    height: 45,
  },

  searchIcon: {
    width: 18,
    height: 18,
    marginHorizontal: 16,
    tintColor: '#777',
  },

  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#000',
  },


  // FILTER STYLES

  filterRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 7,
    marginTop: 12,
    marginBottom: 5,
  },

  filterBox: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 7,
    backgroundColor: '#fff',
  },

  filterLabel: {
    fontSize: 10,
    color: '#777',
    marginBottom: 4,
    fontWeight: '500',
  },

  filterValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  filterValue: {
    flex: 1,
    fontSize: 11,
    color: '#111',
    fontWeight: '600',
  },

  filterArrow: {
    fontSize: 16,
    color: '#555',
    marginLeft: 3,
  },

  clearFilterRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 5,
    marginBottom: 5,
  },

  clearFilterText: {
    fontSize: 12,
    color: 'red',
    fontWeight: '600',
  },


  // FILTER MODAL STYLES

  filterModalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
    elevation: 20,
  },

  filterModal: {
    width: '85%',
    maxHeight: '65%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    elevation: 10,
  },

  filterModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },

  filterModalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#000',
  },

  filterModalClose: {
    fontSize: 19,
    color: '#555',
    paddingHorizontal: 5,
  },

  filterOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },

  filterOptionText: {
    fontSize: 14,
    color: '#111',
  },

  filterOptionSelected: {
    fontWeight: '700',
    color: '#000',
  },

  filterCheck: {
    fontSize: 17,
    fontWeight: '700',
    color: '#000',
  },


  // ARTICLE LIST STYLES

  popularTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginVertical: 10,
  },

  articleListWrapper: {
    backgroundColor: '#F5F5F7',
    marginTop: 10,
  },

  articleListContent: {
    paddingTop: 10,
    paddingBottom: 30,
  },

  articleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: '#FFF',
  },

  articleIcon: {
    width: 31,
    height: 31,
    marginRight: 8,
  },

  Leftarrow: {
    width: 7.86,
    height: 17.21,
    marginLeft: 16,
  },

  articleTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#000',
  },

  articleSub: {
    fontSize: 10,
    color: '#777',
  },

  noArticlesText: {
    textAlign: 'center',
    padding: 25,
    fontSize: 14,
    color: '#777',
  },


  // LOADER

  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },


  // TAB STYLES

  tabContainer: {
    flexDirection: 'row',
    marginTop: 0,
    marginBottom: 5,
  },

  tabButton: {
    flex: 1,
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    alignItems: 'center',
  },

  activeTab: {
    borderBottomColor: '#FFEA00',
  },

  tabText: {
    fontSize: 14,
    color: '#777',
  },

  activeTabText: {
    color: '#000',
    fontWeight: '600',
  },

});
