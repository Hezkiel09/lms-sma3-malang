import { createContext, useContext } from 'react';

const FeedbackContext = createContext(null);

export function useFeedback() {
  const showFeedback = useContext(FeedbackContext);
  if (!showFeedback) {
    throw new Error('useFeedback harus digunakan di dalam FeedbackProvider.');
  }
  return showFeedback;
}

export default FeedbackContext;
