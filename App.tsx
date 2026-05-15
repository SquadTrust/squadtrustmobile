import {NavigationContainer} from '@react-navigation/native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {SafeAreaProvider} from 'react-native-safe-area-context';

import {MainTabParamList, RootStackParamList} from './src/navigation/types';
import AcceptPaymentScreen from './src/screens/AcceptPaymentScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import EscrowSalesScreen from './src/screens/EscrowSalesScreen';
import LoginScreen from './src/screens/LoginScreen';
import TransactionDetailScreen from './src/screens/TransactionDetailScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

function TabIcon({label, color}: {label: string; color: string}) {
  return (
    <View style={styles.tabIcon}>
      <Text style={[styles.tabIconText, {color}]}>{label}</Text>
    </View>
  );
}

function MainTabs(): React.JSX.Element {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#0B6E4F',
        tabBarInactiveTintColor: '#999',
        tabBarStyle: {paddingBottom: 4, height: 56},
      }}>
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          title: 'Home',
          tabBarIcon: ({color}) => <TabIcon label="[H]" color={color} />,
        }}
      />
      <Tab.Screen
        name="AcceptPayment"
        component={AcceptPaymentScreen}
        options={{
          title: 'Pay',
          tabBarIcon: ({color}) => <TabIcon label="[$]" color={color} />,
        }}
      />
      <Tab.Screen
        name="EscrowSales"
        component={EscrowSalesScreen}
        options={{
          title: 'Sales',
          tabBarIcon: ({color}) => <TabIcon label="[S]" color={color} />,
        }}
      />
    </Tab.Navigator>
  );
}

export default function App(): React.JSX.Element {
  return (
    <GestureHandlerRootView style={{flex: 1}}>
      <SafeAreaProvider>
        <NavigationContainer>
          <Stack.Navigator screenOptions={{headerShown: false}}>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Main" component={MainTabs} />
            <Stack.Screen
              name="TransactionDetail"
              component={TransactionDetailScreen}
              options={{
                headerShown: true,
                title: 'Transaction Detail',
                headerTintColor: '#0B6E4F',
              }}
            />
          </Stack.Navigator>
        </NavigationContainer>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  tabIcon: {alignItems: 'center', justifyContent: 'center'},
  tabIconText: {fontSize: 11, fontWeight: '700'},
});
