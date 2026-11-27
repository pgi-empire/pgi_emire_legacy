import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme/colors';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { Loader } from '../../components/Loader';
import { showAlert } from '../../context/AlertContext';
import { api } from '../../services/api';

export const ManageOpeningsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const insets = useSafeAreaInsets();

  const [hasOpenings, setHasOpenings] = useState(false);
  const [roles, setRoles] = useState<string[]>([]);
  const [newRoleInput, setNewRoleInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchOpenings = async () => {
      try {
        const res = await api.get<{ name: string; roles: string[]; has_openings: boolean }>(
          '/api/company/openings'
        );
        setHasOpenings(Boolean(res.has_openings));
        setRoles(res.roles || []);
      } catch (err: any) {
        console.warn('Openings fetch error:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchOpenings();
  }, []);

  const handleAddRole = () => {
    if (!newRoleInput.trim()) return;
    if (roles.includes(newRoleInput.trim())) {
      showAlert('Duplicate Role', 'This role is already in your openings list.');
      return;
    }
    setRoles([...roles, newRoleInput.trim()]);
    setNewRoleInput('');
  };

  const handleRemoveRole = (roleToRemove: string) => {
    setRoles(roles.filter((r) => r !== roleToRemove));
  };

  const handleSaveOpenings = async () => {
    setSaving(true);
    try {
      await api.put('/api/company/openings', {
        roles,
        has_openings: hasOpenings,
      });
      showAlert('Openings Updated', 'Your company hiring status and active roles have been saved.');
    } catch (err: any) {
      showAlert('Save Error', err.message || 'Could not update company openings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Loader message="Loading company hiring configuration..." />;
  }

  return (
    <View style={styles.screen}>
      <Header title="Manage Openings" showBack onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {/* Toggle Status Card */}
        <Card style={styles.toggleCard} variant="elevated">
          <View style={styles.toggleRow}>
            <View style={styles.toggleInfo}>
              <View style={styles.badgeRow}>
                <Badge
                  label={hasOpenings ? 'Currently Hiring' : 'Openings Closed'}
                  variant={hasOpenings ? 'success' : 'neutral'}
                  size="sm"
                />
              </View>
              <Text style={styles.toggleHeading}>Active Campus Hiring Status</Text>
              <Text style={styles.toggleDesc}>
                When active, your company card on the student portal displays a green hiring badge.
              </Text>
            </View>
            <Switch
              value={hasOpenings}
              onValueChange={setHasOpenings}
              trackColor={{ false: '#d1d5db', true: colors.primaryBorder }}
              thumbColor={hasOpenings ? colors.primary : '#9ca3af'}
            />
          </View>
        </Card>

        {/* Roles List Card */}
        <Card style={styles.rolesCard} variant="elevated">
          <Text style={styles.sectionHeading}>Open Job Profiles & Roles</Text>
          <Text style={styles.sectionDesc}>
            Specify the placement roles your recruitment team is looking to fill this cycle.
          </Text>

          {/* Add Role Input */}
          <View style={styles.addRoleRow}>
            <TextInput
              style={styles.addInput}
              placeholder="e.g. Graduate Software Engineer"
              placeholderTextColor={colors.textMuted}
              value={newRoleInput}
              onChangeText={setNewRoleInput}
            />
            <Button
              title="Add Role"
              size="sm"
              variant="primary"
              onPress={handleAddRole}
              icon={<Ionicons name="add" size={18} color="#ffffff" />}
            />
          </View>

          {/* Current Roles Chips */}
          <View style={styles.rolesList}>
            {roles.length === 0 ? (
              <Text style={styles.emptyRolesText}>
                No roles listed yet. Add at least one role above.
              </Text>
            ) : (
              roles.map((r, idx) => (
                <View key={idx} style={styles.roleItem}>
                  <Text style={styles.roleText}>{r}</Text>
                  <TouchableOpacity
                    onPress={() => handleRemoveRole(r)}
                    style={styles.deleteRoleBtn}
                  >
                    <Ionicons name="trash-outline" size={16} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>
        </Card>

        <Button
          title="Save Openings & Roles"
          size="lg"
          variant="primary"
          loading={saving}
          onPress={handleSaveOpenings}
          icon={<Ionicons name="save-outline" size={20} color="#ffffff" />}
          style={styles.saveBtn}
        />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: 16,
    gap: 16,
  },
  toggleCard: {
    padding: 18,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggleInfo: {
    flex: 1,
    marginRight: 14,
  },
  badgeRow: {
    marginBottom: 6,
  },
  toggleHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 4,
  },
  toggleDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  rolesCard: {
    padding: 18,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 4,
  },
  sectionDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 16,
  },
  addRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  addInput: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 44,
    fontSize: 14,
    color: colors.text,
  },
  rolesList: {
    gap: 8,
  },
  roleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  roleText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    flex: 1,
  },
  deleteRoleBtn: {
    padding: 4,
  },
  emptyRolesText: {
    fontSize: 13,
    color: colors.textMuted,
    fontStyle: 'italic',
    paddingVertical: 12,
    textAlign: 'center',
  },
  saveBtn: {
    marginTop: 8,
  },
});
