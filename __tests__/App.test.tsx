import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

test('renders Upstage CRM login flow without crashing', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  expect(tree?.toJSON()).toBeTruthy();
});
