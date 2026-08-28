import React from 'react';
import PageHeader from './PageHeader';

const Header = ({ title }: { title: string }) => {
  return <PageHeader title={title} backgroundColor="#000" textColor="#fff" />;
};

export default Header;
