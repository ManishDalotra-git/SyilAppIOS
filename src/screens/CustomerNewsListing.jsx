
import React, {
  useEffect,
  useState,
  useMemo,
  useCallback,
} from 'react';

import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  Platform,
  StatusBar,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
} from 'react-native';

import {
  useNavigation,
  useRoute,
  useFocusEffect,
} from '@react-navigation/native';

import AsyncStorage from '@react-native-async-storage/async-storage';
import Footer from './components/Footer';

const CustomerNewsListing = () => {
  const navigation = useNavigation();
  const route = useRoute();

  const currentRoute = route.name;

  const [appSupportTeamMember, setAppSupportTeamMember] = useState(false);

  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('ALL');
  const [sortOrder, setSortOrder] = useState('NONE');

  // Custom Modal States
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [activeFilter, setActiveFilter] = useState('MONTH');

  // Fetch News
  const fetchNews = useCallback(async () => {
    try {
      setLoading(true);

      const response = await fetch(
        'https://syilfordealeriosapp.onrender.com/customer-news'
      );

      const data = await response.json();

      const sortedData = (data.results || []).sort(
        (a, b) =>
          new Date(b.publishDate) - new Date(a.publishDate)
      );

      setNews(sortedData);
    } catch (error) {
      console.log('News API Error:', error);
      setNews([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNews();
  }, [fetchNews]);

  // Support Team Member
  useFocusEffect(
    useCallback(() => {
      const getUserData = async () => {
        try {
          const firstName = await AsyncStorage.getItem('userFirstName');
          const lastName = await AsyncStorage.getItem('userLastName');
          const supportMember = await AsyncStorage.getItem(
            'app_support_team_member'
          );

          setAppSupportTeamMember(supportMember === 'Yes');
        } catch (error) {
          console.log('User Data Error:', error);
        }
      };

      getUserData();
    }, [])
  );

  // Available Months - Published News Only
  const availableMonths = useMemo(() => {
    const months = news
      .filter(
        item =>
          item.currentState === 'PUBLISHED' &&
          item.publishDate
      )
      .map(item => {
        const date = new Date(item.publishDate);

        return {
          key: `${date.getFullYear()}-${date.getMonth()}`,
          year: date.getFullYear(),
          month: date.getMonth(),
        };
      });

    const uniqueMonths = [
      ...new Map(
        months.map(item => [item.key, item])
      ).values(),
    ];

    return uniqueMonths.sort(
      (a, b) =>
        new Date(b.year, b.month) -
        new Date(a.year, a.month)
    );
  }, [news]);

  // Search + Month + Sorting
  const filteredNews = useMemo(() => {
    let result = news.filter(
      item => item.currentState === 'PUBLISHED'
    );

    // Search
    if (search.trim() !== '') {
      const searchText = search.trim().toLowerCase();

      result = result.filter(item =>
        (item.htmlTitle || '')
          .toLowerCase()
          .includes(searchText)
      );
    }

    // Month Filter
    if (selectedMonth !== 'ALL') {
      result = result.filter(item => {
        if (!item.publishDate) return false;

        const date = new Date(item.publishDate);

        const monthKey =
          `${date.getFullYear()}-${date.getMonth()}`;

        return monthKey === selectedMonth;
      });
    }

    // Sorting
    if (sortOrder === 'AZ') {
      result.sort((a, b) =>
        (a.htmlTitle || '').localeCompare(
          b.htmlTitle || ''
        )
      );
    } else if (sortOrder === 'ZA') {
      result.sort((a, b) =>
        (b.htmlTitle || '').localeCompare(
          a.htmlTitle || ''
        )
      );
    } else {
      result.sort(
        (a, b) =>
          new Date(b.publishDate) -
          new Date(a.publishDate)
      );
    }

    return result;
  }, [news, search, selectedMonth, sortOrder]);

  // Month Label
  const getMonthLabel = value => {
    if (value === 'ALL') return 'All Months';

    const selected = availableMonths.find(
      item => item.key === value
    );

    if (!selected) return 'All Months';

    return new Date(
      selected.year,
      selected.month
    ).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  };

  // Sort Label
  const getSortLabel = () => {
    if (sortOrder === 'AZ') return 'A - Z';
    if (sortOrder === 'ZA') return 'Z - A';

    return 'None';
  };

  // Open Filter Modal
  const openFilterModal = filterType => {
    setActiveFilter(filterType);
    setFilterModalVisible(true);
  };

  // Select Filter Option
  const handleFilterSelection = value => {
    if (activeFilter === 'MONTH') {
      setSelectedMonth(value);
    } else {
      setSortOrder(value);
    }

    setFilterModalVisible(false);
  };

  // Clear Filters
  const clearFilters = () => {
    setSearch('');
    setSelectedMonth('ALL');
    setSortOrder('NONE');
  };

  // Date Format
  const formatDate = dateValue => {
    if (!dateValue) return '';

    const date = new Date(dateValue);

    if (isNaN(date.getTime())) return '';

    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  // News Item
  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.8}
      onPress={() =>
        navigation.navigate('CustomerNewsDetail', {
          id: item.id,
        })
      }
    >
      <Image
        source={{ uri: item.featuredImage }}
        style={styles.image}
        resizeMode="cover"
      />

      <Text
        allowFontScaling={false}
        style={styles.date}
      >
        {formatDate(item.publishDate)}
      </Text>

      <Text
        allowFontScaling={false}
        style={styles.title}
        numberOfLines={2}
      >
        {item.htmlTitle}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.background}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor="#fff"
      />

      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
          >
            <Image
              source={require('../../images/circle_arrow.png')}
              style={styles.arrowIcon}
              resizeMode="contain"
            />
          </TouchableOpacity>

          <Text
            allowFontScaling={false}
            style={styles.headerTitle}
          >
            Dealer News Listing
          </Text>
        </View>

        <KeyboardAvoidingView
          style={styles.containerInner}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Search */}
          <View style={styles.searchBox}>
            <Image
              source={require('../../images/search_icon.png')}
              style={styles.searchIcon}
              resizeMode="contain"
            />

            <TextInput
              allowFontScaling={false}
              style={styles.searchInput}
              placeholder="Search news..."
              placeholderTextColor="#999"
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
            />
          </View>

          {/* Month and Sort Filters */}
          <View style={styles.filterRow}>
            <TouchableOpacity
              style={styles.filterButton}
              activeOpacity={0.7}
              onPress={() => openFilterModal('MONTH')}
            >
              <Text
                allowFontScaling={false}
                style={styles.filterButtonText}
                numberOfLines={1}
              >
                {getMonthLabel(selectedMonth)}
              </Text>

              <Text style={styles.dropdownArrow}>⌄</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.filterButton}
              activeOpacity={0.7}
              onPress={() => openFilterModal('SORT')}
            >
              <Text
                allowFontScaling={false}
                style={styles.filterButtonText}
              >
                {getSortLabel()}
              </Text>

              <Text style={styles.dropdownArrow}>⌄</Text>
            </TouchableOpacity>
          </View>

          {/* News Count and Clear Filters */}
          <View style={styles.resultRow}>
            <Text
              allowFontScaling={false}
              style={styles.newsCount}
            >
              {filteredNews.length} News Found
            </Text>

            <TouchableOpacity onPress={clearFilters}>
              <Text
                allowFontScaling={false}
                style={styles.clearButtonText}
              >
                Clear Filters
              </Text>
            </TouchableOpacity>
          </View>

          {/* News List */}
          {loading ? (
            <View style={styles.loaderContainer}>
              <ActivityIndicator
                size="large"
                color="#333"
              />
            </View>
          ) : (
            <FlatList
              data={filteredNews}
              renderItem={renderItem}
              keyExtractor={(item, index) =>
                item.id?.toString() || index.toString()
              }
              numColumns={2}
              columnWrapperStyle={styles.columnWrapper}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Text
                    allowFontScaling={false}
                    style={styles.emptyText}
                  >
                    No news found.
                  </Text>
                </View>
              }
            />
          )}
        </KeyboardAvoidingView>

        {/* Custom Filter Modal */}
        <Modal
          visible={filterModalVisible}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() =>
            setFilterModalVisible(false)
          }
        >
          <Pressable
            style={styles.modalOverlay}
            onPress={() => setFilterModalVisible(false)}
          >
            <Pressable
              style={styles.modalContainer}
              onPress={() => {}}
            >
              {/* Modal Header */}
              <View style={styles.modalHeader}>
                <Text
                  allowFontScaling={false}
                  style={styles.modalTitle}
                >
                  {activeFilter === 'MONTH'
                    ? 'Select Month'
                    : 'Sort News'}
                </Text>

                <TouchableOpacity
                  onPress={() =>
                    setFilterModalVisible(false)
                  }
                >
                  <Text style={styles.closeButton}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                style={styles.optionsList}
              >
                {activeFilter === 'MONTH' ? (
                  <>
                    <TouchableOpacity
                      style={styles.optionRow}
                      onPress={() =>
                        handleFilterSelection('ALL')
                      }
                    >
                      <Text
                        allowFontScaling={false}
                        style={styles.optionText}
                      >
                        All Months
                      </Text>

                      {selectedMonth === 'ALL' && (
                        <Text style={styles.selectedIcon}>✓</Text>
                      )}
                    </TouchableOpacity>

                    {availableMonths.map(item => {
                      const label = new Date(
                        item.year,
                        item.month
                      ).toLocaleDateString('en-US', {
                        month: 'long',
                        year: 'numeric',
                      });

                      return (
                        <TouchableOpacity
                          key={item.key}
                          style={styles.optionRow}
                          onPress={() =>
                            handleFilterSelection(item.key)
                          }
                        >
                          <Text
                            allowFontScaling={false}
                            style={styles.optionText}
                          >
                            {label}
                          </Text>

                          {selectedMonth === item.key && (
                            <Text style={styles.selectedIcon}>✓</Text>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </>
                ) : (
                  [
                    { label: 'None', value: 'NONE' },
                    { label: 'A - Z', value: 'AZ' },
                    { label: 'Z - A', value: 'ZA' },
                  ].map(item => (
                    <TouchableOpacity
                      key={item.value}
                      style={styles.optionRow}
                      onPress={() =>
                        handleFilterSelection(item.value)
                      }
                    >
                      <Text
                        allowFontScaling={false}
                        style={styles.optionText}
                      >
                        {item.label}
                      </Text>

                      {sortOrder === item.value && (
                        <Text style={styles.selectedIcon}>✓</Text>
                      )}
                    </TouchableOpacity>
                  ))
                )}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>

        {/* Footer */}
        <Footer
          appSupportTeamMember={appSupportTeamMember}
          currentRoute={currentRoute}
        />
      </View>
    </View>
  );
};

export default CustomerNewsListing;

const styles = StyleSheet.create({
  background: {
    flex: 1,
    backgroundColor: '#fff',
  },

  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingTop: Platform.OS === 'android' ? 40 : 40,
  },

  header: {
    height: 65,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },

  arrowIcon: {
    width: 32,
    height: 32,
  },

  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
    width: '82%',
  },

  containerInner: {
    flex: 1,
    paddingHorizontal: 11,
  },

  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F7',
    marginBottom: 10,
    borderRadius: 10,
    height: 40,
  },

  searchIcon: {
    width: 18,
    height: 18,
    marginHorizontal: 14,
    tintColor: '#777',
  },

  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#000',
    paddingVertical: 0,
  },

  filterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },

  filterButton: {
    flex: 1,
    height: 40,
    backgroundColor: '#F5F5F7',
    borderRadius: 9,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  filterButtonText: {
    flex: 1,
    fontSize: 12,
    color: '#333',
    fontWeight: '500',
  },

  dropdownArrow: {
    fontSize: 19,
    color: '#555',
    marginLeft: 6,
    marginTop: -5,
  },

  resultRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },

  newsCount: {
    fontSize: 11,
    color: '#888',
    fontWeight: '500',
  },

  clearButtonText: {
    fontSize: 11,
    color: '#E53935',
    fontWeight: '500',
  },

  columnWrapper: {
    justifyContent: 'space-between',
  },

  listContent: {
    paddingBottom: 100,
  },

  card: {
    width: '48.5%',
    marginBottom: 16,
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    overflow: 'hidden',
  },

  image: {
    width: '100%',
    height: 140,
  },

  date: {
    fontSize: 11,
    color: '#777',
    paddingHorizontal: 10,
    paddingTop: 10,
  },

  title: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    paddingHorizontal: 10,
    paddingBottom: 12,
    paddingTop: 4,
  },

  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  emptyContainer: {
    paddingTop: 50,
    alignItems: 'center',
  },

  emptyText: {
    fontSize: 14,
    color: '#777',
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 25,
  },

  modalContainer: {
    width: '100%',
    maxHeight: '75%',
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 10,
    elevation: 8,
  },

  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },

  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#222',
  },

  closeButton: {
    fontSize: 20,
    color: '#666',
    paddingHorizontal: 5,
  },

  optionsList: {
    marginTop: 5,
  },

  optionRow: {
    minHeight: 48,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    paddingVertical: 10,
  },

  optionText: {
    fontSize: 14,
    color: '#333',
  },

  selectedIcon: {
    fontSize: 17,
    color: '#E53935',
    fontWeight: '700',
  },
});
