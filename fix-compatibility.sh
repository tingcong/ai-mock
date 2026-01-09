#!/bin/bash

# 增强版 Node.js v14 兼容性修复脚本
# 彻底替换所有不支持的 ||= 操作符

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

print_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

# 检查 Node.js 版本（可选，修复脚本可以在任何 Node.js 版本上运行）
NODE_VERSION=$(node -v 2>/dev/null || echo "unknown")
NODE_MAJOR_VERSION=$(echo $NODE_VERSION | cut -d'v' -f2 | cut -d'.' -f1)

if [ -n "$NODE_MAJOR_VERSION" ] && [ "$NODE_MAJOR_VERSION" -ge 16 ]; then
    print_warn "Node.js 版本 $NODE_VERSION 支持 ||= 操作符，仍将执行修复..."
fi

print_info "开始修复 Node.js v14 不兼容语法..."

# 定义要修复的语法模式
PATTERN="||="

target_dir="."

# 查找所有包含 ||= 的文件
print_info "查找包含不兼容语法的文件..."
INCOMPATIBLE_FILES=$(grep -r "$PATTERN" --include="*.js" --include="*.cjs" --include="*.mjs" "$target_dir" 2>/dev/null || echo "")

if [ -z "$INCOMPATIBLE_FILES" ]; then
    print_info "未找到包含不兼容语法的文件"
    exit 0
fi

# 统计文件数量
FILE_COUNT=$(echo "$INCOMPATIBLE_FILES" | grep -c "^")
print_warn "找到 $FILE_COUNT 个文件包含不兼容语法"

# 创建临时目录存储修复日志
LOG_FILE="fix-compatibility.log"
echo "修复日志 - $(date)" > "$LOG_FILE"
echo "目标目录: $target_dir" >> "$LOG_FILE"
echo "找到 $FILE_COUNT 个文件需要修复" >> "$LOG_FILE"
echo "=" >> "$LOG_FILE"

# 逐行修复
    print_info "开始修复不兼容语法..."

    # 读取包含 ||= 的文件列表，只处理 node_modules 外部的文件
    # 注意：不直接修改 node_modules 中的文件，而是跳过它们
    FILTERED_FILES=""
    while IFS= read -r line; do
        if [[ "$line" != *"node_modules"* ]]; then
            FILTERED_FILES+="$line\n"
        else
            print_warn "跳过 node_modules 中的文件: $line"
            echo "跳过: $line (node_modules 目录)" >> "$LOG_FILE"
        fi
    done <<< "$INCOMPATIBLE_FILES"

    # 如果没有需要修复的文件，退出
    if [ -z "$FILTERED_FILES" ]; then
        print_info "没有需要修复的文件（已跳过所有 node_modules 中的文件）"
        echo "跳过所有 node_modules 中的文件，没有需要修复的文件" >> "$LOG_FILE"
        exit 0
    fi

    # 重新统计需要修复的文件数量
    FILTERED_COUNT=$(echo "$FILTERED_FILES" | grep -c "^")
    print_info "实际需要修复 $FILTERED_COUNT 个文件"

    # 处理过滤后的文件
    while IFS= read -r line; do
        # 解析行信息
        IFS=":" read -r file_path line_number line_content <<< "$line"
        
        print_info "修复文件: $file_path 第 $line_number 行"
        echo "修复: $file_path:$line_number" >> "$LOG_FILE"
        echo "原内容: $line_content" >> "$LOG_FILE"
        
        # 使用纯 Bash 替换逻辑，不使用 sed
        temp_file="temp_$(basename "$file_path")"
        
        # 读取文件内容
        mapfile -t file_lines < "$file_path"
        
        # 修复指定行
        if [[ "$line_number" -le "${#file_lines[@]}" ]]; then
            old_line="${file_lines[$line_number-1]}"
            new_line="$old_line"
            
            # 处理 ||= 操作符，使用简单的字符串匹配和替换
            # 1. 首先检查是否包含 ||= 语法
            if [[ "$old_line" == *"||="* ]]; then
                # 使用简单的字符串替换，将 ||= 替换为 = ... || ...
                # 先处理复杂情况: (a ||= b)[c] = d
                if [[ "$old_line" == *"("*"||="*")"*"["*"]"*"="* ]]; then
                    # 提取变量名和值
                    var_part="${old_line%%||=*}"
                    var_part="${var_part##*(}"
                    
                    val_part="${old_line#*||=}"
                    val_part="${val_part%%)*]*=*}"
                    
                    rest_part="${old_line#*)[*]=}"
                    rest_part="${rest_part%;}"
                    
                    key_part="${old_line#*)*[}"
                    key_part="${key_part%]*=*}"
                    
                    new_line="${var_part} = ${var_part} || ${val_part}; ${var_part}[${key_part}] = ${rest_part};"
                else
                    # 处理简单情况: a ||= b
                    var="${old_line%%||=*}"
                    var="${var// /}"
                    
                    val="${old_line#*||=}"
                    val="${val%;}"
                    
                    new_line="${var} = ${var} || ${val};"
                fi
            fi
            
            # 更新文件内容
            file_lines[$line_number-1]="$new_line"
        fi
        
        # 写入修复后的文件
        printf "%s\n" "${file_lines[@]}" > "$temp_file"
        
        # 替换原文件
        mv "$temp_file" "$file_path"
        
        # 记录修复结果，使用纯 Bash 方式获取指定行
        fixed_line="${file_lines[$line_number-1]}"
        echo "修复后: $fixed_line" >> "$LOG_FILE"
        echo "-" >> "$LOG_FILE"

    done <<< "$FILTERED_FILES"

print_info "修复完成！"
echo "修复完成: $(date)" >> "$LOG_FILE"

# 验证修复结果
print_info "验证修复结果..."
REMAINING=$(grep -r "$PATTERN" --include="*.js" --include="*.cjs" --include="*.mjs" "$target_dir" 2>/dev/null || echo "")

if [ -z "$REMAINING" ]; then
    print_success "所有不兼容语法已修复！"
    echo "验证结果: 所有不兼容语法已修复" >> "$LOG_FILE"
else
    REMAINING_COUNT=$(echo "$REMAINING" | grep -c "^")
    print_warn "仍有 $REMAINING_COUNT 个文件包含不兼容语法，可能需要手动修复："
    echo "$REMAINING" | head -10
    echo "验证结果: 仍有 $REMAINING_COUNT 个文件包含不兼容语法" >> "$LOG_FILE"
    echo "未修复的文件：" >> "$LOG_FILE"
    echo "$REMAINING" >> "$LOG_FILE"
fi

print_info "修复日志已保存到: $LOG_FILE"

print_success "Node.js v14 兼容性修复完成！"