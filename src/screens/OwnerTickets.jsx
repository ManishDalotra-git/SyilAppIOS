
import React, {
  useCallback,
  useState,
  useMemo,
  useRef,
} from 'react';

import {
  StyleSheet,
  Text,
  View,
  Image,
  TouchableOpacity,
  ImageBackground,
  StatusBar,
  Platform,
  Pressable,
  FlatList,
  Modal,
  TextInput,
} from 'react-native';

import {useRoute, useFocusEffect} from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Footer from './components/Footer';

const OPEN_STATUSES = ['173580710', '173580711', '173580712'];
const CLOSED_STATUSES = ['173580713', '984808308', '4'];

const NO_OWNER_MESSAGE =
  'There is no any owner please check your login detail';

const FILTER_OPTIONS = {
  status: [
    {label: 'All', value: 'all'},
    {label: 'Open', value: 'open'},
    {label: 'Closed', value: 'closed'},
  ],
  sort: [
    {label: 'None', value: 'none'},
    {label: 'A-Z', value: 'asc'},
    {label: 'Z-A', value: 'desc'},
  ],
};

const OwnerTickets = ({navigation}) => {
  StatusBar.setTranslucent(true);
  StatusBar.setBackgroundColor('transparent');
  StatusBar.setBarStyle('dark-content');

  const route = useRoute();
  const currentRoute = route.name;

  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(false);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [appSupportTeamMember, setAppSupportTeamMember] = useState(false);

  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('none');
  const [activeFilterModal, setActiveFilterModal] = useState(null);

  const [ownerLookupFailed, setOwnerLookupFailed] = useState(false);
  const [fetchFailed, setFetchFailed] = useState(false);

  // REQUEST MANAGEMENT
  const requestIdRef = useRef(0);

  // FLATLIST REF FOR SCROLL TO TOP
  const flatListRef = useRef(null);

  const ownerId = route.params?.ownerId || '35998790';

  // LOAD USER DATA AND TICKETS WHEN SCREEN FOCUSES
  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const currentRequestId = ++requestIdRef.current;

      const isCurrentRequest = () =>
        isActive && requestIdRef.current === currentRequestId;

      const loadUserAndTickets = async () => {
        try {
          setLoading(true);
          setOwnerLookupFailed(false);
          setFetchFailed(false);
          setActiveFilterModal(null);

          console.log('======================================');
          console.log('OWNER SCREEN FOCUSED');
          console.log('Request ID:', currentRequestId);
          console.log('======================================');

          // STEP 1: READ USER DATA
          const [
            userFirstName,
            userLastName,
            savedEmail,
            supportMember,
          ] = await Promise.all([
            AsyncStorage.getItem('userFirstName'),
            AsyncStorage.getItem('userLastName'),
            AsyncStorage.getItem('userEmail'),
            AsyncStorage.getItem('app_support_team_member'),
          ]);

          if (!isCurrentRequest()) {
            console.log('Old request cancelled after storage read');
            return;
          }

          const loggedInEmail = String(savedEmail || '').trim();
          const normalizedEmail = loggedInEmail.toLowerCase();

          setFirstName(userFirstName || '');
          setLastName(userLastName || '');
          setEmail(loggedInEmail);
          setAppSupportTeamMember(supportMember === 'Yes');

          console.log('Logged in email:', loggedInEmail);
          console.log('Support team member:', supportMember);

          // STEP 2: CHECK EMAIL
          if (!loggedInEmail) {
            console.log('ERROR: Email not found in AsyncStorage');

            setTickets([]);
            setOwnerLookupFailed(true);
            return;
          }

          // STEP 3: GET OWNER ID
          let senderActorId = '';

          if (
            normalizedEmail === 'fabuikema@gmail.com' ||
            normalizedEmail === 'fab@syil.com'
          ) {
            senderActorId = '34789817';
            console.log('Frans owner ID mapping applied'); 
          } else {
            console.log('Calling get-owner-id API...');

            const ownerRes = await fetch(
              'https://syilfordealeriosapp.onrender.com/get-owner-id',
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  email: loggedInEmail,
                }),
              },
            );

            console.log('Owner API status:', ownerRes.status);

            if (!ownerRes.ok) {
              throw new Error(
                `Owner ID API failed: ${ownerRes.status}`,
              );
            }

            const ownerData = await ownerRes.json();

            console.log('Owner API response:', ownerData);

            senderActorId = ownerData.OwnerUserID
              ? String(ownerData.OwnerUserID)
              : '';
          }

          if (!isCurrentRequest()) {
            console.log('Old request cancelled after owner lookup');
            return;
          }

          console.log('Final senderActorId:', senderActorId);

          // STEP 4: CHECK OWNER ID
          if (!senderActorId) {
            console.log('ERROR: Owner ID not found');

            setTickets([]);
            setOwnerLookupFailed(true);
            return;
          }

          setOwnerLookupFailed(false);

          // STEP 5: FETCH OWNER TICKETS
          console.log('Calling get_owner_ticket API...');
          console.log('Request ownerId:', senderActorId);

          const response = await fetch(
            'https://syilfordealeriosapp.onrender.com/get_owner_ticket',
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                ownerId: senderActorId,
              }),
            },
          );

          console.log('Ticket API status:', response.status);

          if (!response.ok) {
            throw new Error(
              `Owner Tickets API failed: ${response.status}`,
            );
          }

          const data = await response.json();

          console.log('========== OWNER TICKET DEBUG ==========');
          console.log('Request ID:', currentRequestId);
          console.log('Logged user email:', loggedInEmail);
          console.log('Final senderActorId:', senderActorId);
          console.log('API response keys:', Object.keys(data || {}));
          console.log(
            'Complete API response:',
            JSON.stringify(data, null, 2),
          );

          const fetchedTickets = Array.isArray(data.tickets)
            ? data.tickets
            : [];

          console.log('API tickets count:', fetchedTickets.length);

          if (fetchedTickets.length > 0) {
            console.log('First ticket:', fetchedTickets[0]);
          } else {
            console.log('API returned an empty tickets array');
          }

          console.log('========================================');

          if (!isCurrentRequest()) {
            console.log('Old request cancelled before state update');
            return;
          }

          setTickets(fetchedTickets);
          setFetchFailed(false);

        } catch (error) {
          console.log('Owner ticket loading error:', error);

          if (isCurrentRequest()) {
            setTickets([]);
            setFetchFailed(true);
            setOwnerLookupFailed(false);
          }

        } finally {
          if (isCurrentRequest()) {
            setLoading(false);
            console.log('Owner ticket loading completed');
          }
        }
      };

      loadUserAndTickets();

      return () => {
        isActive = false;
        console.log('OWNER SCREEN BLURRED:', currentRequestId);
      };
    }, [ownerId]),
  );

  // INITIALS
  const getInitials = (firstName = '', lastName = '') => {
    const f = firstName?.charAt(0)?.toUpperCase() || '';
    const l = lastName?.charAt(0)?.toUpperCase() || '';

    return `${f}${l}`;
  };

  // FORMAT DATE
  const formatDate = dateString => {
    if (!dateString) {
      return '';
    }

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) {
      return '';
    }

    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  // OWNER NAME
  const getStatusText = ownerId => {
    switch (String(ownerId || '')) {
      case '3565407': return 'Tech Striker';
      case '4179990': return 'Pete Nicholls';
      case '18263262': return 'Jorge Murillo';
      case '28520943': return 'Paavo Laaksonen';
      case '31659248': return 'Mr. Xushuo';
      case '34789817': return 'Frans Buikema';
      case '35998790': return 'Mr. Chen';
      case '37497897': return 'Wesley Wang';
      case '39025454': return 'Ulises Rivera';
      case '60897705': return 'Ken Zhong';
      case '75260402': return 'Petr Dostálek';
      case '75329423': return 'Ashot Margaryan';
      case '75539833': return 'Nico Hugo';
      case '75539885': return 'Lev Levaneusky';
      case '76556861': return 'ANTOINE CAGLIOTI';
      case '76783421': return 'Gergő Peresztegi-Nagy';
      case '77228346': return 'Adinath Parmaj';
      case '77549745': return 'Yolyn Sam';
      case '78114697': return 'Nicola Roberts';
      case '78929149': return 'Doris Zhang';
      case '79421375': return 'Alex';
      case '80841596': return 'Xiaoyi Wu';
      case '81074581': return 'Luka Kljajić';
      case '81074588': return 'Renaud Perrin';
      case '81074589': return 'Manuel Weiss';
      case '81952028': return 'Marc Kneeshaw';
      case '81952029': return 'Gary Kneeshaw';
      case '82116023': return 'Ludwin Lai';
      case '82335884': return 'Mavis Xu';
      case '82335897': return 'Molly Che';
      case '82431058': return 'Fawad Khawaja';
      case '82472467': return 'Ramya Poobathy';
      case '82573946': return 'Dimitris Orfanidis';
      case '84095697': return 'gary.wallace@syil.com';
      case '84095698': return 'andrew.boyd@syil.com';
      case '85488871': return 'procurement@gmtgulf.com';
      case '85722551': return 'otorres@hartmetallgroup.com';
      case '85722552': return 'ivan.campos@campostools.com';
      case '85722553': return 'Radu Florin Plaiasu';
      case '85722554': return 'yossi@amg-machinery.com';
      case '85722555': return 'Walid MEZGHANI';
      case '85722556': return 'dan radulescu';
      case '85917932': return 'subhi jain';
      case '86106481': return 'GMT SYIL Support';
      case '86405174': return 'Anna Avetisyan';
      case '86405237': return 'Christian Scott';
      case '86405372': return 'sales@gmtgulf.com';
      case '86406673': return 'Yew Yeen Lee';
      case '87350983': return 'eric@syil.com';
      case '149082415': return 'Lee Wilkinson';
      case '347885886': return 'Brian Ang';
      case '561953197': return 'Evgeniya Ustyuzhanina';
      case '562969186': return 'Stefan Remde';
      case '685062721': return 'ROXANA CARRETO';
      case '730476349': return 'Marcus Refsgaard-Schuhmacher';
      case '739253069': return 'Richard Chagnon';
      case '972378267': return 'mentari@3dzaiku.com';
      case '1041824695': return 'Michal Pecina';
      case '1161041533': return 'James Mak';
      case '1532728806': return 'Joosia Miettinen';
      case '1560210639': return 'Tom Marshallsay';
      case '1682515558': return 'Chris Keller';
      case '1785961231': return 'Siarhei Melianchuk';
      case '1801645151': return 'Ivan Cavalera';
      case '1920062735': return 'Kaan Mehmetoğlu';
      case '1982134575': return 'Jan Crispyn';
      case '2065838673': return "Patrick O'Connor";
      case '2101352153': return 'Vaibhav Bhujbal';
      case '96188330': return 'Fay Zhu';
      default: return 'In Progress';
    }
  };

  // GET TICKET STATUS
  const getTicketStatus = item => {
    return String(item.status || item.hs_pipeline_stage || '');
  };

  // STATUS DOT COLOR
  const getStatusDotColor = item => {
    const status = getTicketStatus(item);

    if (OPEN_STATUSES.includes(status)) {
      return '#16803c';
    }

    if (CLOSED_STATUSES.includes(status)) {
      return '#dc2626';
    }

    return '#999999';
  };

  // FILTER CONFIGURATION
  const activeFilterConfig = {
    status: {
      title: 'Filter by status',
      selectedValue: statusFilter,
      options: FILTER_OPTIONS.status,
    },
    sort: {
      title: 'Sort tickets',
      selectedValue: sortOrder,
      options: FILTER_OPTIONS.sort,
    },
  };

  // FILTER DISPLAY VALUE
  const getFilterDisplayValue = filterName => {
    const config = activeFilterConfig[filterName];

    return (
      config?.options.find(
        option => option.value === config.selectedValue,
      )?.label || ''
    );
  };

  // FILTER SELECTION + SCROLL TO TOP
  const handleFilterSelection = value => {
    if (activeFilterModal === 'status') {
      setStatusFilter(value);
    } else if (activeFilterModal === 'sort') {
      setSortOrder(value);
    }

    setActiveFilterModal(null);

    // SCROLL LIST TO TOP AFTER FILTER
    requestAnimationFrame(() => {
      flatListRef.current?.scrollToOffset({
        offset: 0,
        animated: true,
      });
    });
  };

  // FILTER + SEARCH
  const filteredTickets = useMemo(() => {
    const search = searchText.trim().toLowerCase();

    return tickets.filter(item => {
      const portal = String(item.customer_portal || '')
        .trim()
        .toLowerCase();

      if (portal !== '' && portal !== 'false') {
        return false;
      }

      const status = getTicketStatus(item);

      if (
        statusFilter === 'open' &&
        !OPEN_STATUSES.includes(status)
      ) {
        return false;
      }

      if (
        statusFilter === 'closed' &&
        !CLOSED_STATUSES.includes(status)
      ) {
        return false;
      }

      const subject = String(item.subject || '').toLowerCase();

      if (search && !subject.includes(search)) {
        return false;
      }

      return true;
    });
  }, [tickets, searchText, statusFilter]);

  // SORT TICKETS
  const sortedTickets = useMemo(() => {
    return [...filteredTickets].sort((a, b) => {
      if (sortOrder === 'asc') {
        return String(a.subject || '').localeCompare(
          String(b.subject || ''),
        );
      }

      if (sortOrder === 'desc') {
        return String(b.subject || '').localeCompare(
          String(a.subject || ''),
        );
      }

      const dateA = new Date(a.createdDate).getTime();
      const dateB = new Date(b.createdDate).getTime();

      return (
        (Number.isNaN(dateB) ? 0 : dateB) -
        (Number.isNaN(dateA) ? 0 : dateA)
      );
    });
  }, [filteredTickets, sortOrder]);

  return (
    <ImageBackground style={styles.background} resizeMode="cover">
      <View style={styles.container}>
        <View style={styles.containerInner}>

          {/* HEADER */}
          <View style={styles.flexClass}>
            <Pressable onPress={() => navigation.navigate('Profile')}>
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

            <Pressable onPress={() => navigation.navigate('Ticket')}>
              <Image
                source={require('../../images/ticket.png')}
                style={styles.ticketIcon}
              />
            </Pressable>
          </View>

          {/* SEARCH */}
          <View style={styles.searchContainer}>
            <TextInput
              allowFontScaling={false}
              style={styles.searchInput}
              placeholder="Search by subject..."
              placeholderTextColor="#999"
              value={searchText}
              onChangeText={setSearchText}
              autoCorrect={false}
              returnKeyType="search"
            />
          </View>

          {/* FILTERS - TICKET OWNER FILTER REMOVED */}
          <View style={styles.filterRow}>
            {['status', 'sort'].map(filterName => (
              <TouchableOpacity
                key={filterName}
                activeOpacity={0.75}
                style={styles.filterBox}
                onPress={() => setActiveFilterModal(filterName)}
              >
                <Text style={styles.filterLabel}>
                  {filterName.charAt(0).toUpperCase() +
                    filterName.slice(1)}
                </Text>

                <View style={styles.filterValueRow}>
                  <Text
                    style={styles.filterValue}
                    numberOfLines={1}
                  >
                    {getFilterDisplayValue(filterName)}
                  </Text>

                  <Text style={styles.filterArrow}>⌄</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          {/* FILTER MODAL */}
          <Modal
            visible={Boolean(activeFilterModal)}
            transparent
            animationType="fade"
            onRequestClose={() => setActiveFilterModal(null)}
          >
            <Pressable
              style={styles.modalOverlay}
              onPress={() => setActiveFilterModal(null)}
            >
              <Pressable
                style={styles.modalContent}
                onPress={() => {}}
              >
                <Text style={styles.modalTitle}>
                  {activeFilterModal
                    ? activeFilterConfig[activeFilterModal]?.title
                    : ''}
                </Text>

                {activeFilterModal &&
                  activeFilterConfig[activeFilterModal]?.options.map(
                    (option, index, options) => {
                      const isSelected =
                        option.value ===
                        activeFilterConfig[activeFilterModal]
                          .selectedValue;

                      return (
                        <TouchableOpacity
                          key={option.value}
                          activeOpacity={0.7}
                          style={[
                            styles.modalOption,
                            index === options.length - 1 &&
                              styles.modalOptionLast,
                          ]}
                          onPress={() =>
                            handleFilterSelection(option.value)
                          }
                        >
                          <Text
                            style={[
                              styles.modalOptionText,
                              isSelected &&
                                styles.modalOptionTextSelected,
                            ]}
                          >
                            {option.label}
                          </Text>

                          {isSelected && (
                            <Text style={styles.selectedOptionCheck}>
                              ✓
                            </Text>
                          )}
                        </TouchableOpacity>
                      );
                    },
                  )}
              </Pressable>
            </Pressable>
          </Modal>

          {/* TICKET TABLE */}
          <View style={styles.ticketContainer}>
            <View style={styles.tableHeader}>
              <Text
                allowFontScaling={false}
                style={[
                  styles.cell,
                  styles.ticketIdColumn,
                  styles.headerText,
                ]}
              >
                Ticket ID
              </Text>

              <Text
                allowFontScaling={false}
                style={[
                  styles.cell,
                  styles.subjectColumn,
                  styles.headerText,
                ]}
              >
                Subject
              </Text>

              <Text
                allowFontScaling={false}
                style={[
                  styles.cell,
                  styles.createdColumn,
                  styles.headerText,
                ]}
              >
                Created
              </Text>

              <Text
                allowFontScaling={false}
                style={[
                  styles.cell,
                  styles.ownerColumn,
                  styles.headerText,
                ]}
              >
                Ticket Owner
              </Text>
            </View>

            {loading ? (
              <Text
                allowFontScaling={false}
                style={styles.loadingText}
              >
                Loading tickets...
              </Text>
            ) : (
              <FlatList
                ref={flatListRef}
                data={sortedTickets}
                keyExtractor={(item, index) =>
                  String(item.ticketId || index)
                }
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.listContent}
                renderItem={({item}) => (
                  <Pressable
                    onPress={() =>
                      navigation.navigate('ViewTicketDetail', {
                        ticketId: item.ticketId,
                        subject: item.subject,
                      })
                    }
                  >
                    <View style={styles.tableRow}>
                      {/* TICKET ID + STATUS DOT */}
                      <View
                        style={[
                          styles.ticketIdCell,
                          styles.ticketIdColumn,
                        ]}
                      >
                        <View
                          style={[
                            styles.statusDot,
                            {
                              backgroundColor:
                                getStatusDotColor(item),
                            },
                          ]}
                        />

                        <Text
                          allowFontScaling={false}
                          style={styles.cellIDText}
                          numberOfLines={1}
                        >
                          #{item.ticketId}
                        </Text>

                        {Number(item.dealer_unread_count || 0) > 0 && (
                          <View style={styles.unreadBadge}>
                            <Text
                              allowFontScaling={false}
                              style={styles.unreadBadgeText}
                            >
                              {item.dealer_unread_count}
                            </Text>
                          </View>
                        )}
                      </View>

                      <Text
                        allowFontScaling={false}
                        style={[styles.cell, styles.subjectColumn]}
                        numberOfLines={2}
                      >
                        {item.subject}
                      </Text>

                      <Text
                        allowFontScaling={false}
                        style={[styles.cell, styles.createdColumn]}
                      >
                        {formatDate(item.createdDate)}
                      </Text>

                      <Text
                        allowFontScaling={false}
                        style={[styles.cell, styles.ownerColumn]}
                        numberOfLines={2}
                      >
                        {getStatusText(item.ownerId)}
                      </Text>
                    </View>
                  </Pressable>
                )}
                ListEmptyComponent={
                  <Text style={styles.noTicketText}>
                    {ownerLookupFailed
                      ? NO_OWNER_MESSAGE
                      : fetchFailed
                      ? 'Unable to load tickets. Please try again.'
                      : 'No tickets found'}
                  </Text>
                }
              />
            )}
          </View>
        </View>
      </View>

      {/* FOOTER */}
      <Footer
        appSupportTeamMember={appSupportTeamMember}
        currentRoute={currentRoute}
      />
    </ImageBackground>
  );
};

export default OwnerTickets;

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

  containerInner: {
    flex: 1,
  },

  flexClass: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 26,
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

  // SEARCH
  searchContainer: {
    height: 42,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 50,
    justifyContent: 'center',
    paddingHorizontal: 14,
    marginBottom: 10,
  },

  searchInput: {
    flex: 1,
    paddingVertical: 0,
    fontSize: 13,
    color: '#222',
  },

  // FILTERS
  filterRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 7,
    marginBottom: 10,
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

  // FILTER MODAL
  modalOverlay: {
    flex: 1,
    backgroundColor: '#00000066',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },

  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 10,
    overflow: 'hidden',
  },

  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
  },

  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },

  modalOptionLast: {
    borderBottomWidth: 0,
  },

  modalOptionText: {
    fontSize: 14,
    color: '#333',
  },

  modalOptionTextSelected: {
    color: '#111',
    fontWeight: '700',
  },

  selectedOptionCheck: {
    fontSize: 17,
    color: '#16803c',
    fontWeight: '700',
  },

  // TABLE
  ticketContainer: {
    flex: 1,
    marginTop: 5,
  },

  tableHeader: {
    flexDirection: 'row',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: '#ddd',
  },

  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderColor: '#f0f0f0',
  },

  cell: {
    fontSize: 11,
    color: '#333',
    paddingHorizontal: 3,
  },

  ticketIdColumn: {
    width: '24%',
    flexBasis: '24%',
  },

  subjectColumn: {
    width: '31%',
    flexBasis: '31%',
  },

  createdColumn: {
    width: '19%',
    flexBasis: '19%',
  },

  ownerColumn: {
    width: '26%',
    flexBasis: '26%',
  },

  headerText: {
    fontWeight: '600',
    color: '#000',
    fontSize: 11,
  },

  ticketIdCell: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 3,
  },

  // STATUS DOT
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },

  cellIDText: {
    fontSize: 10,
    color: '#333',
    fontWeight: '700',
    flexShrink: 1,
  },

  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFEA00',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    marginLeft: 5,
  },

  unreadBadgeText: {
    color: '#000',
    fontSize: 11,
    fontWeight: '700',
  },

  listContent: {
    paddingBottom: 300,
  },

  loadingText: {
    textAlign: 'center',
    padding: 10,
  },

  noTicketText: {
    textAlign: 'center',
    marginTop: 20,
    paddingHorizontal: 10,
    color: '#999',
    fontSize: 12,
  },
});
