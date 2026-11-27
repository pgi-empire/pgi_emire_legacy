import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme/colors';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { RESOURCE_KITS, ResourceKit } from '../../data/resourcesData';

export const ResourcesScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const filterTabs = [
    { id: 'all', label: 'All Kits (6)' },
    { id: 'tech', label: 'Technical' },
    { id: 'assessment', label: 'Aptitude & MCQs' },
    { id: 'interview', label: 'Interview Prep' },
    { id: 'resume', label: 'Resume & Portfolio' },
  ];

  const filteredKits =
    selectedCategory === 'all'
      ? RESOURCE_KITS
      : RESOURCE_KITS.filter((k) => k.category === selectedCategory);

  return (
    <View style={styles.screen}>
      <Header title="Placement Prep Hub" showBack onBack={() => navigation.goBack()} />

      {/* Filter Tabs */}
      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {filterTabs.map((tab) => (
            <TouchableOpacity
              key={tab.id}
              style={[styles.tabBtn, selectedCategory === tab.id && styles.tabBtnActive]}
              onPress={() => setSelectedCategory(tab.id)}
            >
              <Text style={[styles.tabText, selectedCategory === tab.id && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {/* Top Notice Banner */}
        <View style={styles.noticeBanner}>
          <Ionicons name="bulb-outline" size={20} color={colors.primary} />
          <View style={styles.noticeTextCol}>
            <Text style={styles.noticeTitle}>Placement Preparation Hub</Text>
            <Text style={styles.noticeDesc}>
              Study kits, domain question banks, and recruiter interview playbooks curated for campus drives.
            </Text>
          </View>
        </View>

        {filteredKits.map((kit) => (
          <Card key={kit.id} style={styles.kitCard} variant="elevated">
            <View style={styles.kitHeader}>
              <Badge label={kit.badge} variant="info" size="sm" />
              <Ionicons name="bookmark-outline" size={18} color={colors.textMuted} />
            </View>

            <Text style={styles.kitTitle}>{kit.title}</Text>
            <Text style={styles.kitDesc}>{kit.description}</Text>

            <View style={styles.sectionBlock}>
              <Text style={styles.blockTitle}>Core Topics Covered:</Text>
              <View style={styles.chipsRow}>
                {kit.topics.map((t, idx) => (
                  <View key={idx} style={styles.chip}>
                    <Text style={styles.chipText}>{t}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.tipsBlock}>
              <Text style={styles.blockTitle}>Key Interview Strategies:</Text>
              {kit.tips.map((tip, idx) => (
                <View key={idx} style={styles.tipRow}>
                  <Ionicons name="checkmark-circle" size={14} color={colors.primary} />
                  <Text style={styles.tipText}>{tip}</Text>
                </View>
              ))}
            </View>

            <Button
              title="Practice in Assessment"
              size="sm"
              variant="outline"
              onPress={() => navigation.navigate('Assessment')}
              icon={<Ionicons name="arrow-forward" size={14} color={colors.primary} />}
              style={styles.kitAction}
            />
          </Card>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  filterBar: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 10,
  },
  filterScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  tabBtn: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
  },
  tabBtnActive: {
    backgroundColor: colors.primary,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  content: {
    padding: 16,
    gap: 14,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryMuted,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    gap: 10,
  },
  noticeTextCol: {
    flex: 1,
  },
  noticeTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  noticeDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 16,
    marginTop: 2,
  },
  kitCard: {
    padding: 18,
  },
  kitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  kitTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 4,
  },
  kitDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
    marginBottom: 14,
  },
  sectionBlock: {
    marginBottom: 12,
  },
  blockTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 6,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  chipText: {
    fontSize: 11,
    color: colors.text,
    fontWeight: '600',
  },
  tipsBlock: {
    marginBottom: 16,
    gap: 6,
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  tipText: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 16,
    flex: 1,
  },
  kitAction: {
    alignSelf: 'flex-end',
  },
});
