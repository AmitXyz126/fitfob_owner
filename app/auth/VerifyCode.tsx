/* eslint-disable react/no-unescaped-entities */
import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Button } from '@/components/Button';
import { Container } from '@/components/Container';
import { AnimatedOtpBox } from '@/components/AnimatedOtpBox';
import { KeyboardAwareScrollView } from '@pietile-native-kit/keyboard-aware-scrollview';
import { useForgotResendOtp, useForgotVerifyOtp } from '@/hooks/useAuth';
import Toast from 'react-native-toast-message';

export default function VerifyCode() {
  const router = useRouter();
  const { email } = useLocalSearchParams();

  const { mutate: resendOtp, isPending: isResending } = useForgotResendOtp();
  const { mutate: verifyOtp, isPending: isVerifying } = useForgotVerifyOtp();

  const [timer, setTimer] = useState(60);
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [waveTrigger, setWaveTrigger] = useState(0);
  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const inputRefs = useRef<(TextInput | null)[]>([]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (timer > 0) setTimer(timer - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timer]);

  const handleChange = (text: string, index: number) => {
    const cleanText = text.replace(/[^0-9]/g, '');
    const wasComplete = otp.every((digit) => digit !== '');

    // Support for Paste / Auto-fill
    if (cleanText.length > 1) {
      const pastedOtp = cleanText.split('').slice(0, 6);
      const newOtp = [...otp];
      pastedOtp.forEach((char, i) => {
        if (index + i < 6) newOtp[index + i] = char;
      });
      setOtp(newOtp);
      if (newOtp.every((digit) => digit !== '')) {
        setWaveTrigger((c) => c + 1);
      }
      const nextFocus = Math.min(index + pastedOtp.length - 1, 5);
      inputRefs.current[nextFocus]?.focus();
      return;
    }

    const newOtp = [...otp];
    newOtp[index] = cleanText;
    setOtp(newOtp);

    if (!wasComplete && newOtp.every((digit) => digit !== '')) {
      setWaveTrigger((c) => c + 1);
    }

    if (cleanText.length !== 0 && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && otp[index] === '' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };


  const isOtpComplete = otp.every((digit) => digit !== '');

  const handleVerify = () => {
    const otpString = otp.join('').trim();
    const identifier = ((email as string) || '').toLowerCase().trim();

    console.log('--- FORGOT PASSWORD VERIFY START ---');
    console.log('Identifier:', identifier);
    console.log('OTP:', otpString);

    verifyOtp(
      {
        identifier: identifier,
        otp: otpString,
      },
      {
        onSuccess: (data) => {
          console.log(data, 'Vergiy otp');
          console.log('✅ Forgot OTP Verified. Token:', data?.resetToken);

          if (data?.resetToken) {
            // Handle reset token case
            router.push({
              pathname: '/auth/CreateNewPassword',
              params: {
                email: identifier,
                resetToken: data.resetToken,
              },
            });
          } else {
            console.warn('⚠️ API Success but missing fields in response:', data);
            router.replace('/auth/Login');
          }
        },
        onError: (error: any) => {
          const errorData = error.response?.data;
          const msg = errorData?.error?.message || errorData?.message || 'Verification Failed';

          console.error('❌ OTP Verify Error:', msg);

          Toast.show({
            type: 'error',
            text1: 'Verification Failed',
            text2: msg,
          });
        },
      }
    );
  };

  const handleResend = () => {
    if (!email) return;
    resendOtp(
      { identifier: (email as string).toLowerCase().trim() },
      {
        onSuccess: () => {
          setTimer(60);
          setOtp(['', '', '', '', '', '']);
          inputRefs.current[0]?.focus();
        },
      }
    );
  };

  return (
    <Container>
      <KeyboardAwareScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled">
        <View className="flex-1 ">
          <View className="mt-6">
            <Text
              className="font-bold text-[32px] leading-tight text-slate-900"
              style={{ fontFamily: 'PlusJakartaSans-Bold' }}>
              Check Your Email
            </Text>
            <Text
              className="mt-3 text-base leading-6 text-slate-400"
              style={{ fontFamily: 'PlusJakartaSans-Medium' }}>
              We sent a reset link to{' '}
              <Text className="font-semibold text-[#F6163C]">{email || 'xyztest@gmail.com'}</Text>
              {'\n'}
              enter 6 digit code that mentioned in the email
            </Text>
          </View>

          <View className="mb-4 mt-6 flex-row justify-between">
            {otp.map((digit, index) => (
              <AnimatedOtpBox
                key={index}
                index={index}
                digit={digit}
                waveTrigger={waveTrigger}
                inputRef={(ref) => {
                  inputRefs.current[index] = ref;
                }}
                boxClassName={`h-14 w-[14%] rounded-[10px] border bg-white ${
                  focusedIndex === index || digit ? 'border-[#F6163C]' : 'border-slate-200'
                }`}
                onFocus={() => setFocusedIndex(index)}
                keyboardType="number-pad"
                maxLength={6}
                value={digit}
                onChangeText={(text) => handleChange(text, index)}
                onKeyPress={(e) => handleKeyPress(e, index)}
                autoFocus={index === 0}
                editable={!isResending && !isVerifying}
              />
            ))}
          </View>

          <View className="mb-2">
            <Button
              title={isVerifying ? 'Verifying...' : 'Verify Code'}
              onPress={handleVerify}
              disabled={!isOtpComplete || isResending || isVerifying}
            />
          </View>

          <View className="flex-row items-center justify-center">
            <Text className="text-sm text-slate-400">Haven't got the email yet? </Text>
            <TouchableOpacity disabled={timer > 0 || isResending} onPress={handleResend}>
              {isResending ? (
                <ActivityIndicator size="small" color="#F6163C" className="ml-2" />
              ) : (
                <Text
                  className={`font-bold text-sm ${timer > 0 ? 'text-slate-300' : 'text-[#F6163C]'}`}>
                  Resend email {timer > 0 && `(00:${timer < 10 ? `0${timer}` : timer})`}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareScrollView>
    </Container>
  );
}
