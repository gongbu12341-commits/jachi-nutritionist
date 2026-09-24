import { createElement } from 'react';
import { getToolIcon } from '../utils/toolIcon';

// 조리 도구 이름에 맞는 아이콘 (예: 국자 → 국그릇+국자, 칼 → 칼)
const ToolIcon = ({ name, ...props }) => createElement(getToolIcon(name), { 'aria-hidden': true, ...props });

export default ToolIcon;
