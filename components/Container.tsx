import { SafeAreaView, Edge } from 'react-native-safe-area-context';
import { ViewStyle } from 'react-native';
import { StatusBar } from 'expo-status-bar';

interface ContainerProps {
  children: React.ReactNode;
  style?: ViewStyle;
  /** Include bottom safe-area edge by default so non-tab screens stay above system nav bars / Home Indicator. */
  safeBottom?: boolean;
  edges?: Edge[];
}

export const Container = ({ children, style, safeBottom = true, edges }: ContainerProps) => {
  const resolvedEdges: Edge[] =
    edges ?? (safeBottom ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']);

  return (
    <SafeAreaView edges={resolvedEdges} style={[style, { flex: 1 }]} className={styles.container}>
      <StatusBar style="dark" animated />
      {children}
    </SafeAreaView>
  );
};

const styles = {
  container: 'flex flex-1 px-4 bg-[#FFF]',
};