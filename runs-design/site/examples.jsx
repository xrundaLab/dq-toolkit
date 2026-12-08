import React from 'react';
import { App, ConfigProvider, theme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { XProvider } from '@ant-design/x';
import { ProConfigProvider } from '@ant-design/pro-components';
import { CheckCircleOutlined, SearchOutlined, EditOutlined } from '@ant-design/icons';
import tokens from '../tokens.json';
import { demos } from './catalog.mjs';
import * as general from './demos/general.jsx';
import * as forms from './demos/forms.jsx';
import * as data from './demos/data.jsx';
import * as navigation from './demos/navigation.jsx';
import * as feedback from './demos/feedback.jsx';
import * as assistant from './demos/assistant.jsx';
import * as task from './demos/task.jsx';
import * as pro from './demos/pro.jsx';

const groups = { general, forms, data, navigation, feedback, assistant, task, pro };
const colorLabels = {
  colorPrimary: '主交互', colorPrimaryHover: '悬停', colorPrimaryActive: '按下', colorPrimaryBg: '选中背景',
  colorLink: '链接', colorLinkHover: '链接悬停', colorLinkActive: '链接按下',
  colorText: '主要文字', colorTextSecondary: '次要文字', colorTextTertiary: '辅助文字',
  colorBgLayout: '页面背景', colorBgContainer: '内容背景', colorFillAlter: '辅助背景',
  colorBorder: '控件边框', colorSplit: '分割线',
};

export function themeConfig(productivity) {
  return {
    algorithm: theme.defaultAlgorithm,
    cssVar: { key: productivity ? 'rd-productivity' : 'rd-ant' },
    ...(productivity ? tokens.antdTheme : {}),
  };
}

export function ThemeProviders({ productivity, children }) {
  return <ConfigProvider locale={zhCN} theme={themeConfig(productivity)}>
    <XProvider><App><ProConfigProvider>{children}</ProConfigProvider></App></XProvider>
  </ConfigProvider>;
}

function SampleGroup({ id, title, children }) {
  return <section data-foundation={id}><h3>{title}</h3><div className="sample-grid">{children}</div></section>;
}

function Foundation({ productivity }) {
  const { token } = theme.useToken();
  const colors = Object.entries(colorLabels).map(([key, label]) => [key, label, token[key]]);
  const ramps = Object.keys(token).filter(key => /^[a-z]+-1$/.test(key)).map(key => key.slice(0, -2));
  const visual = (key, label, style, text) => <div className="sample" key={key} data-token={key}>
    <div className="sample-preview" style={style}>{text}</div>
    <strong>{label}</strong><small>{key} · {token[key]}{typeof token[key] === 'number' ? 'px' : ''}</small>
  </div>;
  return <>
    <SampleGroup id="palette" title="品牌色、主题角色与功能色">
      {Object.entries(tokens.brand).map(([key, value]) => (
        <div className="sample" key={key} data-token={`brand.${key}`}>
          <div className="sample-preview" style={{ background: value }} />
          <strong>VIS · {({ purple: '紫', lime: '青绿', dark: '深色' })[key]}</strong><small>{value}</small>
        </div>
      ))}
      {colors.concat(['colorInfo', 'colorSuccess', 'colorWarning', 'colorError']
        .map(key => [key, key, token[key]])).map(([key, label, value]) => visual(key, label, { background: value }))}
    </SampleGroup>
    <section data-foundation="ramps"><h3>上游色阶与主色派生</h3>
      <div className="sample-grid">
        {Object.keys(token).filter(key => /^colorPrimary.+/.test(key) && !colorLabels[key])
          .map(key => visual(key, '主色派生', { background: token[key] }))}
      </div>
      <details><summary>展开上游预设色阶</summary>
        {ramps.map(name => <div className="rd-ramp" key={name}>
          <strong>{name}</strong>
          <div>{Array.from({ length: 10 }, (_, index) => {
            const key = `${name}-${index + 1}`;
            return <span key={key} data-token={key}><i style={{ background: token[key] }} /><small>{token[key]}</small></span>;
          })}</div>
        </div>)}
      </details>
    </section>
    <SampleGroup id="type" title="桌面字号">
      {Object.entries({ fontSizeHeading3: '页面标题', fontSizeHeading5: '区块标题', fontSize: '正文', fontSizeSM: '说明' })
        .map(([key, label]) => visual(key, label, { fontSize: token[key] }, '润思设计'))}
    </SampleGroup>
    <SampleGroup id="size" title="控件尺寸">
      {['controlHeightSM', 'controlHeight', 'controlHeightLG']
        .map(key => visual(key, '高度', { height: token[key], minHeight: 0 }, 'Aa'))}
    </SampleGroup>
    <SampleGroup id="spacing" title="间距">
      {['paddingXXS', 'paddingXS', 'paddingSM', 'padding', 'paddingLG', 'paddingXL']
        .map(key => visual(key, '间距', {}, <span className="space-mark" style={{ width: token[key] }} />))}
    </SampleGroup>
    <SampleGroup id="radius" title="圆角">
      {['borderRadius', 'borderRadiusLG'].map(key => visual(key, key.endsWith('LG') ? '容器' : '控件',
        { border: `1px solid ${token.colorBorder}`, borderRadius: token[key] }))}
    </SampleGroup>
    <SampleGroup id="shadow" title="阴影">
      {['boxShadow', 'boxShadowSecondary', 'boxShadowTertiary'].map(key => visual(key, '上游阴影', { boxShadow: token[key] }))}
    </SampleGroup>
    <SampleGroup id="icons" title="图标">
      {[['搜索', SearchOutlined], ['编辑', EditOutlined], ['成功', CheckCircleOutlined]]
        .map(([label, Icon]) => <div className="sample" key={label}><div className="sample-preview"><Icon /></div>{label}</div>)}
    </SampleGroup>
    <SampleGroup id="motion" title="动效 · 聚焦或悬停预览">
      {['motionDurationFast', 'motionDurationMid', 'motionDurationSlow'].map(key =>
        visual(key, '上游时长', {}, <span tabIndex={0} className="motion-mark"
          style={{ transitionDuration: token[key], transitionTimingFunction: token.motionEaseInOut }}>预览</span>))}
    </SampleGroup>
    <section data-foundation="status"><h3>语义标签</h3><general.StatusTags tokens={tokens} productivity={productivity} /></section>
  </>;
}

export function Preview({ id, productivity }) {
  const entry = demos.find(demo => demo.id === id);
  const Example = id === 'foundation' ? Foundation : groups[entry.source][entry.component];
  return <ThemeProviders productivity={productivity}>
    <Example tokens={tokens} productivity={productivity} />
  </ThemeProviders>;
}
