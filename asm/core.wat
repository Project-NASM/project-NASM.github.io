
(module

  ;; =====================================================
  ;; PROJECT ASM - CORE ENGINE
  ;; =====================================================

  (memory (export "memory") 1)

  ;; =====================================================
  ;; CALCULATOR
  ;; =====================================================

  (func (export "add") (param $a f64) (param $b f64) (result f64)
    local.get $a
    local.get $b
    f64.add
  )

  (func (export "sub") (param $a f64) (param $b f64) (result f64)
    local.get $a
    local.get $b
    f64.sub
  )

  (func (export "mul") (param $a f64) (param $b f64) (result f64)
    local.get $a
    local.get $b
    f64.mul
  )

  (func (export "div") (param $a f64) (param $b f64) (result f64)
    local.get $a
    local.get $b
    f64.div
  )

  (func (export "square") (param $a f64) (result f64)
    local.get $a
    local.get $a
    f64.mul
  )

  (func (export "square_root") (param $a f64) (result f64)
    local.get $a
    f64.sqrt
  )

  (func (export "absolute") (param $a f64) (result f64)
    local.get $a
    f64.abs
  )

  (func (export "percentage") (param $a f64) (param $b f64) (result f64)
    local.get $a
    local.get $b
    f64.mul
    f64.const 100
    f64.div
  )

  ;; =====================================================
  ;; NOTEPAD
  ;; 16 notes, 1024 bytes each
  ;; =====================================================

  (global $note_base i32 (i32.const 1024))
  (global $note_size i32 (i32.const 1024))

  (func $note_address (param $id i32) (result i32)
    global.get $note_base
    local.get $id
    global.get $note_size
    i32.mul
    i32.add
  )

  (func (export "note_active") (param $id i32) (result i32)
    local.get $id
    i32.const 0
    i32.lt_s
    if (result i32)
      i32.const 0
    else
      local.get $id
      i32.const 16
      i32.ge_s
      if (result i32)
        i32.const 0
      else
        local.get $id
        call $note_address
        i32.load
      end
    end
  )

  (func (export "create_note") (result i32)
    (local $id i32)
    (local $base i32)

    i32.const 0
    local.set $id

    block $done
      loop $search
        local.get $id
        i32.const 16
        i32.ge_s
        br_if $done

        local.get $id
        call $note_address
        local.tee $base
        i32.load
        i32.eqz
        if
          local.get $base
          i32.const 1
          i32.store

          local.get $base
          i32.const 0
          i32.store offset=4

          local.get $base
          i32.const 0
          i32.store offset=8

          local.get $id
          return
        end

        local.get $id
        i32.const 1
        i32.add
        local.set $id
        br $search
      end
    end

    i32.const -1
  )

  (func (export "set_title")
    (param $id i32)
    (param $ptr i32)
    (param $len i32)
    (result i32)

    (local $base i32)
    (local $count i32)
    (local $i i32)

    local.get $id
    i32.const 0
    i32.lt_s
    if (result i32)
      i32.const -1
    else
      local.get $id
      i32.const 16
      i32.ge_s
      if (result i32)
        i32.const -1
      else
        local.get $id
        call $note_address
        local.tee $base
        i32.load
        i32.eqz
        if (result i32)
          i32.const -1
        else
          local.get $len
          i32.const 128
          i32.gt_u
          if (result i32)
            i32.const 128
          else
            local.get $len
          end
          local.set $count

          i32.const 0
          local.set $i

          block $title_done
            loop $title_loop
              local.get $i
              local.get $count
              i32.ge_u
              br_if $title_done

              local.get $base
              local.get $i
              i32.add
              i32.const 12
              i32.add

              local.get $ptr
              local.get $i
              i32.add
              i32.load8_u

              i32.store8

              local.get $i
              i32.const 1
              i32.add
              local.set $i
              br $title_loop
            end
          end

          local.get $base
          local.get $count
          i32.store offset=4

          local.get $count
        end
      end
    end
  )

  (func (export "set_content")
    (param $id i32)
    (param $ptr i32)
    (param $len i32)
    (result i32)

    (local $base i32)
    (local $count i32)
    (local $i i32)

    local.get $id
    i32.const 0
    i32.lt_s
    if (result i32)
      i32.const -1
    else
      local.get $id
      i32.const 16
      i32.ge_s
      if (result i32)
        i32.const -1
      else
        local.get $id
        call $note_address
        local.tee $base
        i32.load
        i32.eqz
        if (result i32)
          i32.const -1
        else
          local.get $len
          i32.const 884
          i32.gt_u
          if (result i32)
            i32.const 884
          else
            local.get $len
          end
          local.set $count

          i32.const 0
          local.set $i

          block $content_done
            loop $content_loop
              local.get $i
              local.get $count
              i32.ge_u
              br_if $content_done

              local.get $base
              local.get $i
              i32.add
              i32.const 140
              i32.add

              local.get $ptr
              local.get $i
              i32.add
              i32.load8_u

              i32.store8

              local.get $i
              i32.const 1
              i32.add
              local.set $i
              br $content_loop
            end
          end

          local.get $base
          local.get $count
          i32.store offset=8

          local.get $count
        end
      end
    end
  )

  (func (export "delete_note") (param $id i32)
    local.get $id
    i32.const 0
    i32.ge_s
    if
      local.get $id
      i32.const 16
      i32.lt_s
      if
        local.get $id
        call $note_address
        i32.const 0
        i32.store
      end
    end
  )

  (func (export "note_title_ptr") (param $id i32) (result i32)
    local.get $id
    call $note_address
    i32.const 12
    i32.add
  )

  (func (export "note_title_len") (param $id i32) (result i32)
    local.get $id
    call $note_address
    i32.load offset=4
  )

  (func (export "note_content_ptr") (param $id i32) (result i32)
    local.get $id
    call $note_address
    i32.const 140
    i32.add
  )

  (func (export "note_content_len") (param $id i32) (result i32)
    local.get $id
    call $note_address
    i32.load offset=8
  )

  ;; =====================================================
  ;; TIMER
  ;; =====================================================

  (global $timer_remaining (mut i32) (i32.const 0))

(func (export "timer_set") (param $seconds i32)
  local.get $seconds
  i32.const 0
  i32.lt_s
  if
    i32.const 0
    global.set $timer_remaining
  else
    local.get $seconds
    global.set $timer_remaining
  end
)

  (func (export "timer_tick")
    global.get $timer_remaining
    i32.const 0
    i32.gt_s
    if
      global.get $timer_remaining
      i32.const 1
      i32.sub
      global.set $timer_remaining
    end
  )

  (func (export "timer_remaining") (result i32)
    global.get $timer_remaining
  )

  (func (export "timer_reset")
    i32.const 0
    global.set $timer_remaining
  )

  ;; =====================================================
  ;; CONVERTER
  ;; =====================================================

  (func (export "km_to_miles") (param $v f64) (result f64)
    local.get $v
    f64.const 0.621371
    f64.mul
  )

  (func (export "miles_to_km") (param $v f64) (result f64)
    local.get $v
    f64.const 1.609344
    f64.mul
  )

  (func (export "meters_to_feet") (param $v f64) (result f64)
    local.get $v
    f64.const 3.28084
    f64.mul
  )

  (func (export "kg_to_pounds") (param $v f64) (result f64)
    local.get $v
    f64.const 2.20462262
    f64.mul
  )

  (func (export "c_to_f") (param $v f64) (result f64)
    local.get $v
    f64.const 1.8
    f64.mul
    f64.const 32
    f64.add
  )

  (func (export "f_to_c") (param $v f64) (result f64)
    local.get $v
    f64.const 32
    f64.sub
    f64.const 1.8
    f64.div
  )

  ;; =====================================================
  ;; TASK MANAGER
  ;; 16 tasks, 256 bytes each
  ;; =====================================================

  (global $task_base i32 (i32.const 20000))

  (func $task_address (param $id i32) (result i32)
    global.get $task_base
    local.get $id
    i32.const 256
    i32.mul
    i32.add
  )

  (func (export "task_active") (param $id i32) (result i32)
    local.get $id
    i32.const 0
    i32.lt_s
    if (result i32)
      i32.const 0
    else
      local.get $id
      i32.const 16
      i32.ge_s
      if (result i32)
        i32.const 0
      else
        local.get $id
        call $task_address
        i32.load
      end
    end
  )

  (func (export "task_create") (result i32)
    (local $id i32)
    (local $base i32)

    i32.const 0
    local.set $id

    block $done
      loop $search
        local.get $id
        i32.const 16
        i32.ge_s
        br_if $done

        local.get $id
        call $task_address
        local.tee $base
        i32.load
        i32.eqz
        if
          local.get $base
          i32.const 1
          i32.store

          local.get $base
          i32.const 0
          i32.store offset=4

          local.get $base
          i32.const 0
          i32.store offset=8

          local.get $id
          return
        end

        local.get $id
        i32.const 1
        i32.add
        local.set $id
        br $search
      end
    end

    i32.const -1
  )

  (func (export "task_delete") (param $id i32)
    local.get $id
    i32.const 0
    i32.ge_s
    if
      local.get $id
      i32.const 16
      i32.lt_s
      if
        local.get $id
        call $task_address
        i32.const 0
        i32.store
      end
    end
  )

  (func (export "task_toggle") (param $id i32)
    (local $base i32)

    local.get $id
    i32.const 0
    i32.ge_s
    if
      local.get $id
      i32.const 16
      i32.lt_s
      if
        local.get $id
        call $task_address
        local.tee $base
        i32.load
        if
          local.get $base
          local.get $base
          i32.load offset=4
          i32.eqz
          i32.store offset=4
        end
      end
    end
  )

  (func (export "task_done") (param $id i32) (result i32)
    local.get $id
    i32.const 0
    i32.lt_s
    if (result i32)
      i32.const 0
    else
      local.get $id
      i32.const 16
      i32.ge_s
      if (result i32)
        i32.const 0
      else
        local.get $id
        call $task_address
        i32.load offset=4
      end
    end
  )

  (func (export "task_set_title")
    (param $id i32)
    (param $ptr i32)
    (param $len i32)
    (result i32)

    (local $base i32)
    (local $count i32)
    (local $i i32)

    local.get $id
    i32.const 0
    i32.lt_s
    if (result i32)
      i32.const -1
    else
      local.get $id
      i32.const 16
      i32.ge_s
      if (result i32)
        i32.const -1
      else
        local.get $id
        call $task_address
        local.tee $base
        i32.load
        i32.eqz
        if (result i32)
          i32.const -1
        else
          local.get $len
          i32.const 244
          i32.gt_u
          if (result i32)
            i32.const 244
          else
            local.get $len
          end
          local.set $count

          i32.const 0
          local.set $i

          block $copy_done
            loop $copy_loop
              local.get $i
              local.get $count
              i32.ge_u
              br_if $copy_done

              local.get $base
              local.get $i
              i32.add
              i32.const 12
              i32.add

              local.get $ptr
              local.get $i
              i32.add
              i32.load8_u

              i32.store8

              local.get $i
              i32.const 1
              i32.add
              local.set $i
              br $copy_loop
            end
          end

          local.get $base
          local.get $count
          i32.store offset=8

          local.get $count
        end
      end
    end
  )

  (func (export "task_title_ptr") (param $id i32) (result i32)
    local.get $id
    call $task_address
    i32.const 12
    i32.add
  )

  (func (export "task_title_len") (param $id i32) (result i32)
    local.get $id
    call $task_address
    i32.load offset=8
  )
)
