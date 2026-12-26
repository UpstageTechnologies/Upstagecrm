import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Svg, { Path } from 'react-native-svg';
import { CRM_COLORS, CRM_SHADOWS } from '../theme/crmTheme';
import { formatINR } from '../services/crmRepository';

export type HeroMetricMode = 'revenue' | 'khata' | 'profit';

interface WalletHeroCardProps {
  ownerName: string;
  shopName: string;
  shopCode: string;
  planLabel: string;
  appBadge?: string;
  totalRevenue: number;
  totalKhataDue: number;
  totalProfit: number;
  isDemo?: boolean;
  onPrimaryAction: () => void;
  onCardPress?: () => void;
}

export const WalletHeroCard: React.FC<WalletHeroCardProps> = ({
  ownerName,
  shopName,
  shopCode,
  planLabel,
  appBadge,
  totalRevenue,
  totalKhataDue,
  totalProfit,
  isDemo,
  onPrimaryAction,
  onCardPress,
}) => {
  const [hidden, setHidden] = useState(false);
  const [metricIndex, setMetricIndex] = useState(0);

  const metrics: Array<{ key: HeroMetricMode; label: string; value: number; cta: string }> = [
    { key: 'revenue', label: 'Total Revenue', value: totalRevenue, cta: 'Collect Due' },
    { key: 'khata', label: 'Khata Receivable', value: totalKhataDue, cta: 'Add Customer' },
    { key: 'profit', label: 'Net Profit', value: totalProfit, cta: 'Add Customer' },
  ];

  const activeMetric = metrics[metricIndex % metrics.length];
  const shortCode = shopCode ? shopCode.slice(-4).toUpperCase() : '5678';

  return (
    <TouchableOpacity
      activeOpacity={0.95}
      onPress={onCardPress}
      style={[styles.wrapper, CRM_SHADOWS.card]}
    >
      {/* Top Iridescent Card Layer peeking out of the pocket */}
      <View style={styles.topCard}>
        <LinearGradient
          colors={['#B8A3FF', '#8A6EFF', '#7353F5']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.topCardRow}>
          <View style={styles.topLeft}>
            <Text style={styles.ownerText} numberOfLines={1}>
              {ownerName || shopName}
            </Text>
            <Text style={styles.cardCodeText}>
              •••• •••• •••• {shortCode}
            </Text>
          </View>
          <View style={styles.topRight}>
            <Text style={styles.brandWordmark}>UPSTAGE</Text>
            <View style={styles.planPill}>
              <Text style={styles.planText}>
                {appBadge || (isDemo ? 'DEMO' : planLabel.split(' ')[0].toUpperCase())}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Curved Pocket Lip SVG Bridge */}
      <View style={styles.pocketSection}>
        <Svg height="24" width="100%" viewBox="0 0 360 24" preserveAspectRatio="none" style={styles.lipSvg}>
          <Path
            d="M0,4 Q180,26 360,4 L360,24 L0,24 Z"
            fill="#5C36D6"
          />
          <Path
            d="M0,4 Q180,26 360,4"
            fill="none"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1.5"
          />
        </Svg>

        {/* Lower Deep Royal Purple Pocket */}
        <View style={styles.lowerPocket}>
          <LinearGradient
            colors={['#5C36D6', '#522CC8', '#3F1FA3']}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <Text style={styles.metricLabel}>{activeMetric.label}</Text>
          <View style={styles.balanceRow}>
            <Text style={styles.balanceValue} numberOfLines={1} adjustsFontSizeToFit>
              {hidden ? '₹ ••••••••' : formatINR(activeMetric.value)}
            </Text>
            <Text style={styles.currencyTag}>INR</Text>
          </View>

          <View style={styles.actionsRow}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={onPrimaryAction}
              style={styles.glassPillBtn}
            >
              <Icon name="plus" size={16} color="#FFFFFF" />
              <Text style={styles.glassPillText}>{activeMetric.cta}</Text>
            </TouchableOpacity>

            <View style={styles.rightButtons}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setMetricIndex((prev) => (prev + 1) % metrics.length)}
                style={styles.glassCircleBtn}
                accessibilityLabel="Switch metric"
              >
                <Icon name="swap-horizontal" size={18} color="#FFFFFF" />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setHidden((prev) => !prev)}
                style={styles.glassCircleBtn}
                accessibilityLabel="Toggle privacy mask"
              >
                <Icon name={hidden ? 'eye-outline' : 'eye-off-outline'} size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: CRM_COLORS.purpleDark,
  },
  topCard: {
    paddingTop: 18,
    paddingHorizontal: 22,
    paddingBottom: 38,
  },
  topCardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  topLeft: {
    flex: 1,
    paddingRight: 12,
  },
  ownerText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  cardCodeText: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 4,
    letterSpacing: 0.7,
  },
  topRight: {
    alignItems: 'flex-end',
  },
  brandWordmark: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.8,
  },
  planPill: {
    marginTop: 4,
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
  },
  planText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  pocketSection: {
    marginTop: -22,
  },
  lipSvg: {
    marginBottom: -1,
  },
  lowerPocket: {
    paddingTop: 6,
    paddingHorizontal: 22,
    paddingBottom: 20,
  },
  metricLabel: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 12.5,
    fontWeight: '600',
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 4,
    gap: 8,
  },
  balanceValue: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
    maxWidth: '84%',
  },
  currencyTag: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 12,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  glassPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.20)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 99,
  },
  glassPillText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  rightButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  glassCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
